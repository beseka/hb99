import type { Json } from '@mandala/supabase'
import { supabase } from '../lib/supabase'
import {
  migrate,
  planMode,
  uniqueId,
  type Appearance,
  type Board,
  type Data,
  type Profile,
} from '../model'
import {
  enqueueChange,
  listOutbox,
  readSnapshot,
  removeOutboxItems,
  writeSnapshot,
  type OutboxChange,
} from './idb'

export type ReminderSettings = {
  daily_enabled: boolean
  daily_time: string
  weekly_summary: boolean
}

export type SyncState = {
  data: Data
  reminderSettings: ReminderSettings
  pendingCount: number
  lastSyncAt: string | null
  rejectedReasons: string[]
}

const DEFAULT_REMINDERS: ReminderSettings = {
  daily_enabled: true,
  daily_time: '09:00',
  weekly_summary: false,
}

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul'
  } catch {
    return 'Europe/Istanbul'
  }
}

export async function resolveAvatarUrl(avatarPath: string | undefined): Promise<string> {
  if (!avatarPath) return ''
  if (avatarPath.startsWith('http://') || avatarPath.startsWith('https://') || avatarPath.startsWith('data:')) {
    return avatarPath
  }
  if (!supabase) return ''
  const { data } = await supabase.storage.from('avatars').createSignedUrl(avatarPath, 3600)
  return data?.signedUrl ?? ''
}

export async function uploadAvatarFile(userId: string, file: File): Promise<{ path: string; url: string }> {
  if (!supabase) throw new Error('Backend yapılandırılmamış.')
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${userId}/avatar.${ext}`
  const { error } = await supabase.storage.from('avatars').upload(path, file, {
    upsert: true,
    contentType: file.type,
  })
  if (error) throw new Error(error.message)
  const url = await resolveAvatarUrl(path)
  return { path, url }
}

/**
 * Ensures every board, branch, and action carries a client-generated UUID so
 * offline edits and sync updates can address rows deterministically.
 */
export function ensureBoardIds(board: Board): Board {
  const copy = structuredClone(board)
  if (!copy.id) copy.id = uniqueId()
  copy.branches = copy.branches.map((br) => ({
    ...br,
    id: br.id || uniqueId(),
    actions: br.actions.map((a) => ({
      ...a,
      id: a.id || uniqueId(),
    })),
  }))
  return copy
}

function dbProfileToLocal(
  row: {
    display_name: string
    avatar_path: string
    week_starts_monday: boolean
    motion: boolean
    appearance: Appearance
    timezone: string
  },
  avatarUrl: string,
): Profile {
  return {
    name: row.display_name || 'Kullanıcı',
    avatar: avatarUrl,
    avatarPath: row.avatar_path || '',
    monday: row.week_starts_monday,
    motion: row.motion,
    appearance: row.appearance,
    timezone: row.timezone,
  }
}

export async function loadCachedUserData(userId: string): Promise<SyncState | null> {
  const snap = await readSnapshot(userId)
  if (!snap) return null
  const outbox = await listOutbox(userId)
  return {
    data: { profile: snap.profile as Profile, board: snap.board as Board | null },
    reminderSettings: snap.reminder_settings ?? DEFAULT_REMINDERS,
    pendingCount: outbox.length,
    lastSyncAt: snap.last_sync_at,
    rejectedReasons: [],
  }
}

export async function syncWithServer(userId: string): Promise<SyncState | null> {
  if (!supabase || !navigator.onLine) return loadCachedUserData(userId)

  const rejectedReasons: string[] = []
  const outbox = await listOutbox(userId)

  if (outbox.length > 0) {
    const { data: pushRes, error: pushErr } = await supabase
      .schema('api')
      .rpc('push_changes', { p_changes: outbox as unknown as Json })

    if (!pushErr && pushRes && typeof pushRes === 'object' && 'results' in pushRes) {
      const results = (pushRes as { results: Array<{ change_id: string; status: string; reason?: string }> })
        .results
      const doneIds: string[] = []
      for (const r of results) {
        if (r.status === 'applied' || r.status === 'stale' || r.status === 'rejected') {
          doneIds.push(r.change_id)
          if (r.status === 'rejected' && r.reason) rejectedReasons.push(r.reason)
        }
      }
      await removeOutboxItems(doneIds)
    }
  }

  const [{ data: profileRow, error: profileErr }, { data: reminderRow }, { data: boardJson }, { data: authData }] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('reminder_settings').select('*').eq('user_id', userId).maybeSingle(),
      supabase.schema('api').rpc('get_board', {}),
      supabase.auth.getUser(),
    ])

  if (profileErr) console.error('[Mandala] profiles select error:', profileErr.message)

  const authUser = authData?.user
  const meta = (authUser?.user_metadata ?? {}) as Record<string, unknown>
  const authName =
    String(meta.full_name ?? meta.name ?? '').trim() ||
    (authUser?.email ? authUser.email.split('@')[0] : '') ||
    'Kullanıcı'
  const authAvatar = String(meta.avatar_url ?? meta.picture ?? '').trim()

  const rawAvatarPath = profileRow?.avatar_path || authAvatar
  const avatarUrl = await resolveAvatarUrl(rawAvatarPath)
  const profile: Profile = profileRow
    ? {
        ...dbProfileToLocal(profileRow, avatarUrl),
        name:
          profileRow.display_name && profileRow.display_name !== 'Kullanıcı'
            ? profileRow.display_name
            : authName,
        avatarPath: rawAvatarPath,
      }
    : {
        name: authName,
        avatar: avatarUrl,
        avatarPath: rawAvatarPath,
        monday: true,
        motion: true,
        appearance: 'ink',
        timezone: browserTimezone(),
      }

  const board = (boardJson as unknown as Board | null) ?? null
  const reminderSettings: ReminderSettings = reminderRow
    ? {
        daily_enabled: reminderRow.daily_enabled,
        daily_time: reminderRow.daily_time.slice(0, 5),
        weekly_summary: reminderRow.weekly_summary,
      }
    : DEFAULT_REMINDERS

  const now = new Date().toISOString()
  const remaining = await listOutbox(userId)

  await writeSnapshot({
    user_id: userId,
    last_sync_at: now,
    profile,
    board,
    reminder_settings: reminderSettings,
  })

  return {
    data: { profile, board },
    reminderSettings,
    pendingCount: remaining.length,
    lastSyncAt: now,
    rejectedReasons,
  }
}

export async function createBoardRemote(
  userId: string,
  board: Board,
  replaceExisting = true,
): Promise<Board> {
  if (!supabase) throw new Error('Backend yapılandırılmamış.')
  const prepared = ensureBoardIds(board)
  const { data, error } = await supabase.schema('api').rpc('create_board', {
    p_payload: prepared as unknown as Json,
    p_replace_existing: replaceExisting,
  })
  if (error) throw new Error(error.message)
  const created = data as unknown as Board
  const snap = await readSnapshot(userId)
  await writeSnapshot({
    user_id: userId,
    last_sync_at: new Date().toISOString(),
    profile: snap?.profile ?? { name: 'Kullanıcı', avatar: '', monday: true, motion: true, appearance: 'ink' },
    board: created,
    reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
  })
  return created
}

export async function queueAndSyncBoardDiff(
  userId: string,
  prev: Board | null,
  next: Board,
  profile: Profile,
): Promise<{ pendingCount: number }> {
  const ts = new Date().toISOString()
  const changes: OutboxChange[] = []

  if (!prev || prev.id !== next.id) {
    // Full board creation requires online RPC or immediate creation
    if (navigator.onLine && supabase) {
      await createBoardRemote(userId, next, true)
      return { pendingCount: (await listOutbox(userId)).length }
    }
  } else {
    if (
      prev.name !== next.name ||
      prev.note !== next.note ||
      prev.color !== next.color ||
      prev.icon !== next.icon
    ) {
      changes.push({
        change_id: uniqueId(),
        user_id: userId,
        entity: 'board',
        id: next.id,
        client_updated_at: ts,
        data: { name: next.name, note: next.note, color: next.color, icon: next.icon },
      })
    }

    next.branches.forEach((br, b) => {
      const pBr = prev.branches[b]
      if (br.id && (!pBr || pBr.name !== br.name || pBr.note !== br.note)) {
        changes.push({
          change_id: uniqueId(),
          user_id: userId,
          entity: 'branch',
          id: br.id,
          client_updated_at: ts,
          data: { name: br.name, note: br.note },
        })
      }

      br.actions.forEach((act, a) => {
        const pAct = pBr?.actions[a]
        if (!act.id) return
        const mode = planMode(act)
        const canonicalMode = mode === 'legacy' ? 'weekly' : mode
        const changedMeta =
          !pAct ||
          pAct.name !== act.name ||
          pAct.note !== act.note ||
          pAct.target !== act.target ||
          pAct.start !== act.start ||
          pAct.once !== act.once ||
          pAct.weeks !== act.weeks ||
          JSON.stringify(pAct.weekdays) !== JSON.stringify(act.weekdays)

        if (changedMeta) {
          changes.push({
            change_id: uniqueId(),
            user_id: userId,
            entity: 'action',
            id: act.id,
            client_updated_at: ts,
            data: {
              name: act.name,
              note: act.note,
              mode: canonicalMode,
              target: act.target,
              weekdays: canonicalMode === 'weekly' ? act.weekdays : [],
              start_date: act.start,
              once_date: canonicalMode === 'once' ? act.once : '',
              weeks: canonicalMode === 'weekly' ? (act.weeks ?? 4) : '',
            },
          })
        }

        const prevLogs = new Set(pAct?.logs ?? [])
        const nextLogs = new Set(act.logs)
        for (const day of nextLogs) {
          if (!prevLogs.has(day)) {
            changes.push({
              change_id: uniqueId(),
              user_id: userId,
              entity: 'log',
              client_updated_at: ts,
              data: { action_id: act.id, log_date: day, done: true },
            })
          }
        }
        for (const day of prevLogs) {
          if (!nextLogs.has(day)) {
            changes.push({
              change_id: uniqueId(),
              user_id: userId,
              entity: 'log',
              client_updated_at: ts,
              data: { action_id: act.id, log_date: day, done: false },
            })
          }
        }
      })
    })
  }

  for (const c of changes) await enqueueChange(c)

  const snap = await readSnapshot(userId)
  await writeSnapshot({
    user_id: userId,
    last_sync_at: snap?.last_sync_at ?? null,
    profile,
    board: next,
    reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
  })

  if (navigator.onLine && supabase && changes.length > 0) {
    const synced = await syncWithServer(userId)
    return { pendingCount: synced?.pendingCount ?? 0 }
  }

  return { pendingCount: (await listOutbox(userId)).length }
}

export async function queueAndSyncProfile(
  userId: string,
  profile: Profile,
  board: Board | null,
): Promise<void> {
  const ts = new Date().toISOString()
  await enqueueChange({
    change_id: uniqueId(),
    user_id: userId,
    entity: 'profile',
    client_updated_at: ts,
    data: {
      display_name: profile.name,
      avatar_path: profile.avatarPath ?? '',
      week_starts_monday: profile.monday,
      motion: profile.motion,
      appearance: profile.appearance ?? 'ink',
      timezone: profile.timezone ?? browserTimezone(),
    },
  })
  const snap = await readSnapshot(userId)
  await writeSnapshot({
    user_id: userId,
    last_sync_at: snap?.last_sync_at ?? null,
    profile,
    board,
    reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
  })
  if (navigator.onLine && supabase) {
    await syncWithServer(userId)
  }
}

export async function queueAndSyncBoardDelete(
  userId: string,
  boardId: string,
  profile: Profile,
): Promise<void> {
  const ts = new Date().toISOString()
  await enqueueChange({
    change_id: uniqueId(),
    user_id: userId,
    entity: 'board_delete',
    id: boardId,
    client_updated_at: ts,
    data: {},
  })
  const snap = await readSnapshot(userId)
  await writeSnapshot({
    user_id: userId,
    last_sync_at: snap?.last_sync_at ?? null,
    profile,
    board: null,
    reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
  })
  if (navigator.onLine && supabase) {
    await syncWithServer(userId)
  }
}

export async function saveReminderSettings(
  userId: string,
  settings: ReminderSettings,
): Promise<void> {
  const ts = new Date().toISOString()
  await enqueueChange({
    change_id: uniqueId(),
    user_id: userId,
    entity: 'reminder_settings',
    client_updated_at: ts,
    data: settings,
  })
  if (navigator.onLine && supabase) {
    await syncWithServer(userId)
  }
}

// ---------------------------------------------------------------------------
// Legacy localStorage detection & import helper
// ---------------------------------------------------------------------------

export function findImportableLocalBoard(userId: string): Board | null {
  try {
    if (localStorage.getItem(`mandala-v2-imported-${userId}`)) return null
    const rawV2 = localStorage.getItem('mandala-v2')
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Data
      if (parsed.board && !parsed.board.sample) return parsed.board
    }
    const rawV1 = localStorage.getItem('mandala-v1')
    if (rawV1) {
      const migrated = migrate(JSON.parse(rawV1))
      if (migrated.board && !migrated.board.sample) return migrated.board
    }
  } catch {
    /* ignore */
  }
  return null
}

export function markLocalBoardImported(userId: string) {
  try {
    localStorage.setItem(`mandala-v2-imported-${userId}`, new Date().toISOString())
  } catch {
    /* ignore */
  }
}
