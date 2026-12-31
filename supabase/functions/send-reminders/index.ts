import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import nodemailer from 'npm:nodemailer@6.9.16'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

// TODO(launch): Replace temporary Gmail SMTP secrets (SMTP_HOST/SMTP_USER/SMTP_PASS)
// with RESEND_API_KEY + verified RESEND_FROM_EMAIL before public launch.
// When RESEND_API_KEY is set, Resend is automatically preferred over SMTP.

type ReminderRow = {
  user_id: string
  daily_enabled: boolean
  daily_time: string
  weekly_summary: boolean
  profiles: {
    display_name: string
    timezone: string
  } | null
}

const WINDOW_MINUTES = 15

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function localParts(now: Date | number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  })
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]))
  const hour = Number(parts.hour) % 24
  const minute = Number(parts.minute)
  const localDate = `${parts.year}-${parts.month}-${parts.day}`
  const minutes = hour * 60 + minute
  const isSunday = parts.weekday === 'Sun'
  return { localDate, minutes, isSunday }
}

function timeToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/**
 * Returns the local delivery date (YYYY-MM-DD) if `targetMinutes` fell inside
 * the trailing [now - WINDOW_MINUTES + 1, now] window (handling midnight wrap
 * such as 23:55 dispatched on the 00:00 tick), or null if not due.
 */
function dueDailyDate(now: Date, tz: string, targetMinutes: number): string | null {
  const cur = localParts(now, tz)
  const diff = (cur.minutes - targetMinutes + 1440) % 1440
  if (diff >= WINDOW_MINUTES) return null
  if (cur.minutes >= targetMinutes) return cur.localDate
  // Wrapped past midnight: attribute delivery to the previous local day
  return localParts(now.getTime() - diff * 60_000, tz).localDate
}

type MailPayload = {
  to: string
  subject: string
  html: string
}

function createMailer() {
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const resendFrom = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Mandala Up <hatirlatma@mandalaup.com>'

  if (resendKey) {
    return {
      provider: 'resend' as const,
      async send(mail: MailPayload) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [mail.to],
            subject: mail.subject,
            html: mail.html,
          }),
        })
        if (!res.ok) {
          const text = await res.text()
          throw new Error(`Resend error ${res.status}: ${text}`)
        }
      },
    }
  }

  const smtpHost = Deno.env.get('SMTP_HOST')
  const smtpPort = Number(Deno.env.get('SMTP_PORT') ?? '465')
  const smtpUser = Deno.env.get('SMTP_USER')
  const smtpPass = Deno.env.get('SMTP_PASS')
  const smtpFrom = Deno.env.get('SMTP_FROM') ?? (smtpUser ? `Mandala Up <${smtpUser}>` : '')

  if (smtpHost && smtpUser && smtpPass && smtpFrom) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    })
    return {
      provider: 'smtp' as const,
      async send(mail: MailPayload) {
        await transporter.sendMail({
          from: smtpFrom,
          to: mail.to,
          subject: mail.subject,
          html: mail.html,
        })
      },
    }
  }

  return null
}

async function dispatchReminder(
  admin: ReturnType<typeof createClient>,
  mailer: ReturnType<typeof createMailer>,
  params: {
    userId: string
    kind: 'daily' | 'weekly'
    localDate: string
    mail: MailPayload
  },
): Promise<'sent' | 'skipped_already' | 'skipped_no_provider' | { error: string }> {
  const { userId, kind, localDate, mail } = params

  const { data: already, error: readErr } = await admin
    .from('reminder_deliveries')
    .select('user_id')
    .eq('user_id', userId)
    .eq('kind', kind)
    .eq('local_date', localDate)
    .maybeSingle()

  if (readErr) {
    return { error: `${kind}:${userId}:read:${readErr.message}` }
  }
  if (already) return 'skipped_already'

  if (!mailer) return 'skipped_no_provider'

  // Atomically claim the (user_id, kind, local_date) slot BEFORE sending so
  // overlapping workers cannot send duplicate emails.
  const { error: claimErr } = await admin.from('reminder_deliveries').insert({
    user_id: userId,
    kind,
    local_date: localDate,
  })

  if (claimErr) {
    // PostgreSQL unique violation (23505) or concurrent insert means another worker won the slot
    if ((claimErr as { code?: string }).code === '23505') {
      return 'skipped_already'
    }
    const { data: raced } = await admin
      .from('reminder_deliveries')
      .select('user_id')
      .eq('user_id', userId)
      .eq('kind', kind)
      .eq('local_date', localDate)
      .maybeSingle()
    if (raced) return 'skipped_already'
    return { error: `${kind}:${userId}:delivery_claim:${claimErr.message}` }
  }

  try {
    await mailer.send(mail)
    return 'sent'
  } catch (e) {
    // Release claimed slot on provider failure so the reminder can be retried
    const table = admin.from('reminder_deliveries') as unknown as {
      delete?: () => {
        eq: (k: string, v: string) => {
          eq: (k: string, v: string) => { eq: (k: string, v: string) => Promise<unknown> }
        }
      }
    }
    if (typeof table.delete === 'function') {
      await table
        .delete()
        .eq('user_id', userId)
        .eq('kind', kind)
        .eq('local_date', localDate)
        .catch(() => {})
    }
    return { error: `${kind}:${userId}:${e instanceof Error ? e.message : String(e)}` }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const cronSecret = Deno.env.get('CRON_SECRET')
  const appUrl = Deno.env.get('APP_URL')?.trim().replace(/\/$/, '')

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'server_misconfigured' }, 500)
  }

  // Require either CRON_SECRET or service_role bearer token
  const authHeader = req.headers.get('Authorization') ?? ''
  const expectedSecret = cronSecret || serviceRoleKey
  if (authHeader !== `Bearer ${expectedSecret}`) {
    return jsonResponse({ error: 'unauthorized' }, 401)
  }

  const mailer = createMailer()
  // Never send an arbitrary or local destination in production mail.
  if (mailer && appUrl !== 'https://app.mandalaup.com') {
    return jsonResponse({ error: 'invalid_app_url' }, 500)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Paginate beyond PostgREST's 1000-row default cap when range() is available
  const allSettings: ReminderRow[] = []
  const pageSize = 1000
  for (let offset = 0; ; offset += pageSize) {
    const baseQuery = admin
      .from('reminder_settings')
      .select('user_id, daily_enabled, daily_time, weekly_summary, profiles(display_name, timezone)')
      .or('daily_enabled.eq.true,weekly_summary.eq.true') as unknown as {
      range?: (from: number, to: number) => Promise<{ data: ReminderRow[] | null; error: { message: string } | null }>
    } & Promise<{ data: ReminderRow[] | null; error: { message: string } | null }>

    const { data: batch, error } =
      typeof baseQuery.range === 'function'
        ? await baseQuery.range(offset, offset + pageSize - 1)
        : await baseQuery

    if (error) {
      return jsonResponse({ error: error.message }, 500)
    }
    const rows = (batch ?? []) as unknown as ReminderRow[]
    allSettings.push(...rows)
    if (typeof baseQuery.range !== 'function' || rows.length < pageSize) break
  }

  const now = new Date()
  let sentDaily = 0
  let sentWeekly = 0
  let skippedNoProvider = 0
  const errors: string[] = []

  for (const row of allSettings) {
    const tz = row.profiles?.timezone || 'Europe/Istanbul'
    const safeName = escapeHtml((row.profiles?.display_name || 'Merhaba').split(' ')[0])
    const { localDate, minutes, isSunday } = localParts(now, tz)

    const targetMinutes = timeToMinutes(row.daily_time || '09:00')
    const dailyDeliveryDate = row.daily_enabled ? dueDailyDate(now, tz, targetMinutes) : null
    // Sunday 19:00 - 19:15 local time
    const dueWeekly = row.weekly_summary && isSunday && minutes >= 19 * 60 && minutes < 19 * 60 + WINDOW_MINUTES

    if (!dailyDeliveryDate && !dueWeekly) continue

    const { data: authUser } = await admin.auth.admin.getUserById(row.user_id)
    const userObj = authUser?.user as { email?: string; email_confirmed_at?: string | null; banned_until?: string | null } | undefined
    const email = userObj?.email
    if (!email) continue
    // Never send reminder emails to unconfirmed or banned accounts
    if (!userObj?.email_confirmed_at) continue
    if (userObj?.banned_until && new Date(userObj.banned_until) > now) continue

    if (dailyDeliveryDate) {
      const outcome = await dispatchReminder(admin, mailer, {
        userId: row.user_id,
        kind: 'daily',
        localDate: dailyDeliveryDate,
        mail: {
          to: email,
          subject: 'Bugünkü hedeflerin seni bekliyor · Mandala Up',
          html: `<p>Merhaba ${safeName},</p><p>Bugünkü eylemlerini görmek ve işaretlemek için panona göz at.</p><p><a href="${appUrl}/bugun">Bugün sayfasını aç</a></p>`,
        },
      })
      if (outcome === 'sent') sentDaily++
      else if (outcome === 'skipped_no_provider') skippedNoProvider++
      else if (typeof outcome === 'object') errors.push(outcome.error)
    }

    if (dueWeekly) {
      const outcome = await dispatchReminder(admin, mailer, {
        userId: row.user_id,
        kind: 'weekly',
        localDate,
        mail: {
          to: email,
          subject: 'Mandala Up haftalık ilerleme özetin',
          html: `<p>Merhaba ${safeName},</p><p>Bu haftaki ilerlemeni analiz ekranında inceleyebilir, gelecek haftanı planlayabilirsin.</p><p><a href="${appUrl}/analizler">Analizleri aç</a></p>`,
        },
      })
      if (outcome === 'sent') sentWeekly++
      else if (outcome === 'skipped_no_provider') skippedNoProvider++
      else if (typeof outcome === 'object') errors.push(outcome.error)
    }
  }

  return jsonResponse({
    ok: errors.length === 0,
    provider: mailer?.provider ?? 'none',
    sentDaily,
    sentWeekly,
    skippedNoProvider,
    errors,
  })
})
