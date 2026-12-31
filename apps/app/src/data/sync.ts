import type { Json, User } from '@mandala/supabase'
import { supabase } from '../lib/supabase'
import {
  migrate,
  dateKey,
  upgrade,
  type OldBoard,
  uniqueId,
  type Appearance,
  type Board,
  type Data,
  type Profile,
} from '../model'
import { listOutbox, readSnapshot, removeOutboxItems, writeSnapshot, type OutboxChange } from './idb'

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
  incomplete?: boolean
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
  if (
    avatarPath.startsWith('http://') ||
    avatarPath.startsWith('https://') ||
    avatarPath.startsWith('data:')
  ) {
    return avatarPath
  }
  if (!supabase) return ''
  const { data } = await supabase.storage.from('avatars').createSignedUrl(avatarPath, 3600)
  return data?.signedUrl ?? ''
}

let lastClientTs = 0
function nextClientTs(): string {
  lastClientTs = Math.max(Date.now(), lastClientTs + 1)
  return new Date(lastClientTs).toISOString()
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
  // Best-effort cleanup of stale avatar files with other extensions
  const stale = ['png', 'webp', 'jpg'].filter((e) => e !== ext).map((e) => `${userId}/avatar.${e}`)
  void supabase.storage.from('avatars').remove(stale).catch(() => {})
  const url = await resolveAvatarUrl(path)
  return { path, url }
}

/**
 * Ensures every board, branch, and action carries a client-generated UUID so
 * offline edits and sync updates can address rows deterministically.
 */
export function ensureBoardIds(board: Board): Board {
  const copy = structuredClone(board)
  const validId = (id?: string) =>
    id && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) ? id : uniqueId()
  copy.id = validId(copy.id)
  copy.branches = copy.branches.map((br) => ({
    ...br,
    id: validId(br.id),
    actions: br.actions.map((a) => ({
      ...a,
      id: validId(a.id),
    })),
  }))
  return copy
}

// A signed-in user has an identity even before optional account data loads.
export function sessionProfile(user: User): Profile {
  const meta = user.user_metadata ?? {}
  const name =
    [meta.full_name, meta.name, user.email?.split('@')[0]]
      .find((value) => typeof value === 'string' && value.trim())
      ?.trim() || 'Kullanıcı'
  const avatar =
    [meta.avatar_url, meta.picture].find(
      (value) => typeof value === 'string' && value.startsWith('https://'),
    ) || ''
  return {
    name,
    avatar,
    avatarPath: avatar,
    monday: true,
    motion: true,
    appearance: 'ink',
    timezone: browserTimezone(),
  }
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
  const profile = snap.profile as Profile
  const board = snap.board as Board | null
  const data =
    board && !board.end ? upgrade({ profile, board: snap.board as OldBoard }, dateKey()) : { profile, board }
  return {
    data: { ...data, archives: snap.archives as Board[] | undefined },
    reminderSettings: snap.reminder_settings ?? DEFAULT_REMINDERS,
    pendingCount: outbox.length,
    lastSyncAt: snap.last_sync_at,
    rejectedReasons: [],
  }
}

// Serialize requests per account, including across tabs where Web Locks are available.
const tails = new Map<string, Promise<unknown>>()
async function ordered<T>(key: string, operation: () => Promise<T>): Promise<T> {
  if (navigator.locks) return await navigator.locks.request('mandala-' + key, operation)
  const result = (tails.get(key) ?? Promise.resolve()).then(operation, operation)
  tails.set(key, result)
  const clear = () => {
    if (tails.get(key) === result) tails.delete(key)
  }
  result.then(clear, clear)
  return result
}

export class SyncConflict extends Error {}
export class ActiveBoardChanged extends Error {
  constructor(readonly current: Board | null) {
    super('Aktif pano değişti.')
  }
}

async function checkSession(userId: string) {
  const session = await supabase?.auth.getSession()
  if (session?.data.session?.user.id !== userId) throw new Error('Oturum değişti.')
}

async function pushPending(userId: string): Promise<string[]> {
  if (!supabase || !navigator.onLine) return []
  const rejectedReasons: string[] = []
  const outbox = await ordered('cache-' + userId, () => listOutbox(userId))

  if (outbox.length > 0) {
    await checkSession(userId)
    const { data: pushRes, error: pushErr } = await supabase
      .schema('api')
      .rpc('push_changes', { p_changes: outbox as unknown as Json })

    if (pushErr) throw pushErr
    if (pushRes && typeof pushRes === 'object' && 'results' in pushRes) {
      const results = (pushRes as { results: Array<{ change_id: string; status: string; reason?: string }> })
        .results
      const pending = new Set(outbox.map((c) => c.change_id))
      for (const r of results) {
        if (!pending.delete(r.change_id) || !['applied', 'rejected', 'stale'].includes(r.status))
          throw new Error('Geçersiz eşitleme yanıtı.')
        if (r.status !== 'applied')
          rejectedReasons.push(r.status === 'stale' ? 'stale' : r.reason || 'rejected')
      }
      if (pending.size) throw new Error('Eksik eşitleme yanıtı.')
      await removeOutboxItems(outbox.map((c) => c.change_id))
    } else throw new Error('Sunucudan geçerli bir yanıt alınamadı.')
  }
  return rejectedReasons
}

// The snapshot was already updated locally. Avoid downloading all archived
// boards, the profile, avatar and full active board on each checkmark.
async function flush(userId: string) {
  const rejected = await ordered(userId, () => pushPending(userId))
  if (rejected.length) {
    window.dispatchEvent(new CustomEvent('mandala-conflict', { detail: { userId, reasons: rejected } }))
    throw new SyncConflict()
  }
}

export async function syncWithServer(userId: string): Promise<SyncState | null> {
  if (!supabase || !navigator.onLine) return loadCachedUserData(userId)
  return ordered(userId, () => pull(userId))
}

async function pull(userId: string): Promise<SyncState> {
  if (!supabase || !navigator.onLine) throw new Error('Bağlantı kurulamadı.')
  const rejectedReasons = await pushPending(userId)
  const [
    { data: profileRow, error: profileErr },
    { data: reminderRow, error: reminderErr },
    { data: boardJson, error: boardErr },
    { data: archiveJson, error: archiveErr },
    { data: authData },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('reminder_settings').select('*').eq('user_id', userId).maybeSingle(),
    supabase.schema('api').rpc('get_board', {}),
    supabase.schema('api').rpc('get_archives', {}),
    supabase.auth.getUser(),
  ])

  // A failed board read must never be interpreted as permission to start over.
  if (boardErr) throw boardErr
  if (authData.user?.id !== userId) throw new Error('Oturum değişti.')
  const fallback = sessionProfile(authData.user)
  const cached = profileErr || reminderErr || archiveErr ? await loadCachedUserData(userId) : null
  const rawAvatarPath = profileRow ? profileRow.avatar_path : fallback.avatarPath
  const profile: Profile = profileRow
    ? {
        ...dbProfileToLocal(profileRow, await resolveAvatarUrl(rawAvatarPath)),
        name:
          profileRow.display_name.trim() && !['Kullanıcı', 'Misafir'].includes(profileRow.display_name.trim())
            ? profileRow.display_name.trim()
            : fallback.name,
        avatarPath: rawAvatarPath,
      }
    : (cached?.data.profile ?? fallback)

  const board = (boardJson as unknown as Board | null) ?? null
  const archives = archiveErr ? (cached?.data.archives ?? []) : ((archiveJson ?? []) as unknown as Board[])
  const reminderSettings: ReminderSettings = reminderRow
    ? {
        daily_enabled: reminderRow.daily_enabled,
        daily_time: reminderRow.daily_time.slice(0, 5),
        weekly_summary: reminderRow.weekly_summary,
      }
    : (cached?.reminderSettings ?? DEFAULT_REMINDERS)

  const now = new Date().toISOString()
  // Edits made while the read was in flight take priority over the old response.
  return ordered('cache-' + userId, async () => {
    const remaining = await listOutbox(userId)
    if (remaining.length) {
      const current = await loadCachedUserData(userId)
      if (!current) throw new Error('Bekleyen kayıtlar var.')
      return { ...current, rejectedReasons }
    }

    await writeSnapshot({
      user_id: userId,
      last_sync_at: now,
      profile,
      board,
      archives,
      reminder_settings: reminderSettings,
    })

    return {
      data: { profile, board, archives },
      reminderSettings,
      pendingCount: remaining.length,
      lastSyncAt: now,
      incomplete: Boolean(profileErr || reminderErr || archiveErr),
      rejectedReasons,
    }
  })
}

export async function createBoardRemote(
  userId: string,
  board: Board,
  replaceExisting: string | false = false,
): Promise<Board> {
  const client = supabase
  if (!client) throw new Error('Backend yapılandırılmamış.')
  if (!navigator.onLine) throw new Error('Pano oluşturmak için bağlantı gerekiyor.')
  return ordered(userId, async () => {
    const conflicts = await pushPending(userId)
    if (conflicts.length) {
      window.dispatchEvent(new CustomEvent('mandala-conflict', { detail: { userId, reasons: conflicts } }))
      throw new SyncConflict()
    }
    const prepared = ensureBoardIds(board)
    const active = async () => {
      const { data, error } = await client.schema('api').rpc('get_board', {})
      if (error) throw error
      await checkSession(userId)
      return data as unknown as Board | null
    }
    // Confirmations apply only to the board that was visible when the user consented.
    await checkSession(userId)
    const previous = replaceExisting ? await active() : null
    if (replaceExisting && previous?.id !== replaceExisting && previous?.id !== prepared.id)
      throw new ActiveBoardChanged(previous)
    let created = previous?.id === prepared.id ? previous : null
    if (!created) {
      const { data, error } = await client.schema('api').rpc('create_board', {
        p_payload: prepared as unknown as Json,
        p_replace_existing: Boolean(replaceExisting),
      })
      if (error || !data) {
        // A lost response does not mean the transaction was rolled back.
        const current = await active()
        if (current?.id !== prepared.id) {
          if (current && current.id !== replaceExisting) throw new ActiveBoardChanged(current)
          throw error ?? new Error('Pano kaydedilemedi.')
        }
        created = current
      } else created = data as unknown as Board
    }
    const snap = await readSnapshot(userId)
    await writeSnapshot({
      user_id: userId,
      last_sync_at: new Date().toISOString(),
      profile: snap?.profile ?? {
        name: 'Kullanıcı',
        avatar: '',
        monday: true,
        motion: true,
        appearance: 'ink',
      },
      board: created,
      archives:
        replaceExisting && (snap?.board as Board | null)?.id === replaceExisting && snap?.board
          ? [snap.board, ...(snap.archives ?? [])]
          : snap?.archives,
      reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
    })
    return created
  })
}

export async function queueAndSyncBoardDiff(
  userId: string,
  prev: Board | null,
  next: Board,
  profile: Profile,
): Promise<{ pendingCount: number }> {
  const ts = nextClientTs()
  const changes: OutboxChange[] = []

  if (!prev || prev.id !== next.id) {
    // Full board creation requires online RPC or immediate creation
    if (navigator.onLine && supabase) {
      await createBoardRemote(userId, next, false)
      return { pendingCount: (await listOutbox(userId)).length }
    }
  } else {
    const boardPatch: Record<string, unknown> = {}
    if (prev.name !== next.name) boardPatch.name = next.name
    if (prev.note !== next.note) boardPatch.note = next.note
    if (prev.color !== next.color) boardPatch.color = next.color
    if (prev.icon !== next.icon) boardPatch.icon = next.icon
    if (prev.start !== next.start) boardPatch.start = next.start
    if (prev.end !== next.end) boardPatch.end = next.end
    if (Object.keys(boardPatch).length > 0) {
      changes.push({
        change_id: uniqueId(),
        user_id: userId,
        entity: 'board',
        id: next.id,
        client_updated_at: ts,
        data: boardPatch,
      })
    }

    next.branches.forEach((br, b) => {
      const pBr = prev.branches[b]
      if (br.id) {
        const branchPatch: Record<string, unknown> = {}
        if (!pBr || pBr.name !== br.name) branchPatch.name = br.name
        if (!pBr || pBr.note !== br.note) branchPatch.note = br.note
        if (Object.keys(branchPatch).length > 0) {
          changes.push({
            change_id: uniqueId(),
            user_id: userId,
            entity: 'branch',
            id: br.id,
            client_updated_at: ts,
            data: branchPatch,
          })
        }
      }

      br.actions.forEach((act, a) => {
        const pAct = pBr?.actions[a]
        if (!act.id) return
        const actionPatch: Record<string, unknown> = {}
        if (!pAct || pAct.name !== act.name) actionPatch.name = act.name
        if (!pAct || pAct.note !== act.note) actionPatch.note = act.note
        if (!pAct || pAct.mode !== act.mode) {
          actionPatch.mode = act.mode
          actionPatch.weekdays = act.mode === 'weekdays' ? act.weekdays : []
        }
        if (!pAct || pAct.repeats !== act.repeats) actionPatch.repeats = act.repeats
        if (!pAct || pAct.addedOn !== act.addedOn) actionPatch.addedOn = act.addedOn ?? null
        if (
          act.mode === 'weekdays' &&
          (!pAct || JSON.stringify(pAct.weekdays) !== JSON.stringify(act.weekdays))
        ) {
          actionPatch.weekdays = act.weekdays
        }

        if (Object.keys(actionPatch).length > 0) {
          changes.push({
            change_id: uniqueId(),
            user_id: userId,
            entity: 'action',
            id: act.id,
            client_updated_at: ts,
            data: actionPatch,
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

  await ordered('cache-' + userId, async () => {
    const snap = await readSnapshot(userId)
    await writeSnapshot(
      {
        user_id: userId,
        last_sync_at: snap?.last_sync_at ?? null,
        profile,
        board: next,
        archives: snap?.archives,
        reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
      },
      changes,
    )
  })
  if (changes.length > 0) await flush(userId)

  return { pendingCount: (await listOutbox(userId)).length }
}

export async function queueAndSyncProfile(
  userId: string,
  profile: Profile,
  board: Board | null,
): Promise<void> {
  const ts = nextClientTs()
  let hasChanges = false
  await ordered('cache-' + userId, async () => {
    const snap = await readSnapshot(userId)
    const prev = snap?.profile as Profile | undefined
    const patch: Record<string, unknown> = {}
    if (!prev || prev.name !== profile.name) patch.display_name = profile.name
    if (!prev || (prev.avatarPath ?? '') !== (profile.avatarPath ?? ''))
      patch.avatar_path = profile.avatarPath ?? ''
    if (!prev || prev.monday !== profile.monday) patch.week_starts_monday = profile.monday
    if (!prev || prev.motion !== profile.motion) patch.motion = profile.motion
    if (!prev || (prev.appearance ?? 'ink') !== (profile.appearance ?? 'ink'))
      patch.appearance = profile.appearance ?? 'ink'
    if (!prev || (prev.timezone ?? browserTimezone()) !== (profile.timezone ?? browserTimezone()))
      patch.timezone = profile.timezone ?? browserTimezone()

    const outboxItems: OutboxChange[] = []
    if (Object.keys(patch).length > 0) {
      hasChanges = true
      outboxItems.push({
        change_id: uniqueId(),
        user_id: userId,
        entity: 'profile',
        client_updated_at: ts,
        data: patch,
      })
    }
    await writeSnapshot(
      {
        user_id: userId,
        last_sync_at: snap?.last_sync_at ?? null,
        profile,
        board: board && !board.sample ? { ...board, monday: profile.monday } : null,
        archives: snap?.archives,
        reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
      },
      outboxItems,
    )
  })
  if (hasChanges) await flush(userId)
}

export async function queueAndSyncBoardDelete(
  userId: string,
  boardId: string,
  profile: Profile,
  archive = false,
): Promise<void> {
  const ts = nextClientTs()
  await ordered('cache-' + userId, async () => {
    const change: OutboxChange = {
      change_id: uniqueId(),
      user_id: userId,
      entity: archive ? 'board_archive' : 'board_delete',
      id: boardId,
      client_updated_at: ts,
      data: {},
    }
    const snap = await readSnapshot(userId)
    await writeSnapshot(
      {
        user_id: userId,
        last_sync_at: snap?.last_sync_at ?? null,
        profile,
        board: null,
        archives: archive && snap?.board ? [snap.board, ...(snap.archives ?? [])] : snap?.archives,
        reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
      },
      [change],
    )
  })
  await flush(userId)
}

export async function restoreArchiveRemote(
  userId: string,
  boardId: string,
): Promise<{ board: Board; archives: Board[] }> {
  const client = supabase
  if (!client) throw new Error('Backend yapılandırılmamış.')
  if (!navigator.onLine) throw new Error('Arşivi geri yüklemek için bağlantı gerekiyor.')
  return ordered(userId, async () => {
    const conflicts = await pushPending(userId)
    if (conflicts.length) {
      window.dispatchEvent(new CustomEvent('mandala-conflict', { detail: { userId, reasons: conflicts } }))
      throw new SyncConflict()
    }
    await checkSession(userId)
    const { data, error } = await client.schema('api').rpc('restore_archive', { p_board_id: boardId })
    if (error || !data) throw error ?? new Error('Arşiv geri yüklenemedi.')
    const restored = data as unknown as Board
    const { data: archiveJson } = await client.schema('api').rpc('get_archives', {})
    const archives = (archiveJson ?? []) as unknown as Board[]
    await ordered('cache-' + userId, async () => {
      const snap = await readSnapshot(userId)
      await writeSnapshot({
        user_id: userId,
        last_sync_at: new Date().toISOString(),
        profile: snap?.profile ?? {
          name: 'Kullanıcı',
          avatar: '',
          monday: true,
          motion: true,
          appearance: 'ink',
        },
        board: restored,
        archives,
        reminder_settings: snap?.reminder_settings ?? DEFAULT_REMINDERS,
      })
    })
    return { board: restored, archives }
  })
}

export async function deleteArchiveRemote(userId: string, boardId: string): Promise<void> {
  const client = supabase
  if (!client) throw new Error('Backend yapılandırılmamış.')
  if (!navigator.onLine) throw new Error('Arşivi silmek için bağlantı gerekiyor.')
  await ordered(userId, async () => {
    await checkSession(userId)
    const { error } = await client.schema('api').rpc('delete_archive', { p_board_id: boardId })
    if (error) throw error
    await ordered('cache-' + userId, async () => {
      const snap = await readSnapshot(userId)
      if (!snap) return
      const nextArchives = ((snap.archives ?? []) as Board[]).filter((b) => b.id !== boardId)
      await writeSnapshot({ ...snap, archives: nextArchives })
    })
    try {
      localStorage.removeItem('mandala-days-' + boardId)
    } catch {
      /* unavailable */
    }
  })
}

export async function saveReminderSettings(userId: string, settings: ReminderSettings): Promise<void> {
  const ts = nextClientTs()
  let hasChanges = false
  await ordered('cache-' + userId, async () => {
    const snap = await readSnapshot(userId)
    const prev = snap?.reminder_settings
    const patch: Record<string, unknown> = {}
    if (!prev || prev.daily_enabled !== settings.daily_enabled) patch.daily_enabled = settings.daily_enabled
    if (!prev || prev.daily_time !== settings.daily_time) patch.daily_time = settings.daily_time
    if (!prev || prev.weekly_summary !== settings.weekly_summary) patch.weekly_summary = settings.weekly_summary
    // Always send full settings when nothing differed so explicit saves (e.g. validation tests) still flush
    const data = Object.keys(patch).length > 0 ? patch : settings
    hasChanges = true
    const change: OutboxChange = {
      change_id: uniqueId(),
      user_id: userId,
      entity: 'reminder_settings',
      client_updated_at: ts,
      data,
    }
    await writeSnapshot(snap ? { ...snap, reminder_settings: settings } : null, [change])
  })
  if (hasChanges) await flush(userId)
}

// ---------------------------------------------------------------------------
// Legacy localStorage detection & import helper
// ---------------------------------------------------------------------------

export function findImportableLocalBoard(userId: string): Board | null {
  try {
    if (localStorage.getItem(`mandala-v2-imported-${userId}`)) return null
    const raw = localStorage.getItem('mandala-v3')
    const rawV2 = localStorage.getItem('mandala-v2')
    const rawV1 = localStorage.getItem('mandala-v1')
    const data: Data | null = raw
      ? JSON.parse(raw)
      : rawV2
        ? upgrade(JSON.parse(rawV2), dateKey())
        : rawV1
          ? upgrade(migrate<OldBoard>(JSON.parse(rawV1)), dateKey())
          : null
    if (data?.board && !data.board.sample) return data.board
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
