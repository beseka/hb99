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

function localParts(now: Date, timeZone: string) {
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
  const localDate = `${parts.year}-${parts.month}-${parts.day}`
  const minutes = Number(parts.hour) * 60 + Number(parts.minute)
  const isSunday = parts.weekday === 'Sun'
  return { localDate, minutes, isSunday }
}

function timeToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

type MailPayload = {
  to: string
  subject: string
  html: string
}

function createMailer() {
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const resendFrom = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Mandala <hatirlatma@mandala.com>'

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
  const smtpFrom = Deno.env.get('SMTP_FROM') ?? (smtpUser ? `Mandala <${smtpUser}>` : '')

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const cronSecret = Deno.env.get('CRON_SECRET')
  const appUrl = Deno.env.get('APP_URL') ?? 'http://127.0.0.1:5174'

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
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: settings, error } = await admin
    .from('reminder_settings')
    .select('user_id, daily_enabled, daily_time, weekly_summary, profiles(display_name, timezone)')
    .or('daily_enabled.eq.true,weekly_summary.eq.true')

  if (error) {
    return jsonResponse({ error: error.message }, 500)
  }

  const now = new Date()
  let sentDaily = 0
  let sentWeekly = 0
  let skippedNoProvider = 0
  const errors: string[] = []

  for (const row of (settings ?? []) as unknown as ReminderRow[]) {
    const tz = row.profiles?.timezone || 'Europe/Istanbul'
    const name = (row.profiles?.display_name || 'Merhaba').split(' ')[0]
    const { localDate, minutes, isSunday } = localParts(now, tz)

    const targetMinutes = timeToMinutes(row.daily_time || '09:00')
    const dueDaily = row.daily_enabled && minutes >= targetMinutes && minutes < targetMinutes + 15
    // Sunday 19:00 - 19:15 local time
    const dueWeekly = row.weekly_summary && isSunday && minutes >= 19 * 60 && minutes < 19 * 60 + 15

    if (!dueDaily && !dueWeekly) continue

    const { data: authUser } = await admin.auth.admin.getUserById(row.user_id)
    const email = authUser?.user?.email
    if (!email) continue

    if (dueDaily) {
      const { data: already } = await admin
        .from('reminder_deliveries')
        .select('user_id')
        .eq('user_id', row.user_id)
        .eq('kind', 'daily')
        .eq('local_date', localDate)
        .maybeSingle()

      if (!already) {
        if (!mailer) {
          skippedNoProvider++
        } else {
          try {
            await mailer.send({
              to: email,
              subject: 'Bugünün Mandala eylemleri seni bekliyor',
              html: `<p>Merhaba ${name},</p><p>Bugünkü eylemlerini görmek ve işaretlemek için panona göz at.</p><p><a href="${appUrl}/bugun">Bugün sayfasını aç</a></p>`,
            })
            await admin.from('reminder_deliveries').insert({
              user_id: row.user_id,
              kind: 'daily',
              local_date: localDate,
            })
            sentDaily++
          } catch (e) {
            errors.push(`daily:${row.user_id}:${e instanceof Error ? e.message : String(e)}`)
          }
        }
      }
    }

    if (dueWeekly) {
      const { data: already } = await admin
        .from('reminder_deliveries')
        .select('user_id')
        .eq('user_id', row.user_id)
        .eq('kind', 'weekly')
        .eq('local_date', localDate)
        .maybeSingle()

      if (!already) {
        if (!mailer) {
          skippedNoProvider++
        } else {
          try {
            await mailer.send({
              to: email,
              subject: 'Haftalık Mandala ilerleme özetin',
              html: `<p>Merhaba ${name},</p><p>Bu haftaki ilerlemeni analiz ekranında inceleyebilir, gelecek haftanı planlayabilirsin.</p><p><a href="${appUrl}/analizler">Analizleri aç</a></p>`,
            })
            await admin.from('reminder_deliveries').insert({
              user_id: row.user_id,
              kind: 'weekly',
              local_date: localDate,
            })
            sentWeekly++
          } catch (e) {
            errors.push(`weekly:${row.user_id}:${e instanceof Error ? e.message : String(e)}`)
          }
        }
      }
    }
  }

  return jsonResponse({
    ok: true,
    provider: mailer?.provider ?? 'none',
    sentDaily,
    sentWeekly,
    skippedNoProvider,
    errors,
  })
})
