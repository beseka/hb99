import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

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

async function sendResendEmail(params: {
  apiKey: string
  from: string
  to: string
  subject: string
  html: string
}) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Resend error ${res.status}: ${text}`)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const cronSecret = Deno.env.get('CRON_SECRET')
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Mandala <hatirlatma@mandala.com>'
  const appUrl = Deno.env.get('APP_URL') ?? 'https://app.mandala.com'

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'server_misconfigured' }, 500)
  }

  // Require either CRON_SECRET or service_role bearer token
  const authHeader = req.headers.get('Authorization') ?? ''
  const expectedSecret = cronSecret || serviceRoleKey
  if (authHeader !== `Bearer ${expectedSecret}`) {
    return jsonResponse({ error: 'unauthorized' }, 401)
  }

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
        if (resendKey) {
          await sendResendEmail({
            apiKey: resendKey,
            from: fromEmail,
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
        } else {
          skippedNoProvider++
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
        if (resendKey) {
          await sendResendEmail({
            apiKey: resendKey,
            from: fromEmail,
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
        } else {
          skippedNoProvider++
        }
      }
    }
  }

  return jsonResponse({ ok: true, sentDaily, sentWeekly, skippedNoProvider })
})
