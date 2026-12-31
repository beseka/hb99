// Lightweight IndexedDB store for per-user offline snapshot and outbox queue.
// Falls back cleanly to in-memory maps if IndexedDB is unavailable.

const DB_NAME = 'mandala-sync-v1'
const DB_VERSION = 1

export type OutboxChange = {
  change_id: string
  user_id: string
  entity:
    'profile' | 'reminder_settings' | 'board' | 'board_delete' | 'board_archive' | 'branch' | 'action' | 'log'
  id?: string
  client_updated_at: string
  data: Record<string, unknown>
}

export type CachedSnapshot = {
  user_id: string
  last_sync_at: string | null
  profile: unknown
  board: unknown
  archives?: unknown[]
  reminder_settings?: {
    daily_enabled: boolean
    daily_time: string
    weekly_summary: boolean
  }
}

const memKv = new Map<string, CachedSnapshot>()
const memOutbox = new Map<string, OutboxChange>()

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'user_id' })
        }
        if (!db.objectStoreNames.contains('outbox')) {
          const store = db.createObjectStore('outbox', { keyPath: 'change_id' })
          store.createIndex('by_user', 'user_id', { unique: false })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function readSnapshot(userId: string): Promise<CachedSnapshot | null> {
  const db = await openDb()
  if (!db) return memKv.get(userId) ?? null
  return new Promise((resolve) => {
    const tx = db.transaction('snapshots', 'readonly')
    const req = tx.objectStore('snapshots').get(userId)
    req.onsuccess = () => resolve((req.result as CachedSnapshot | undefined) ?? null)
    req.onerror = () => resolve(null)
  })
}

// Keep the cached view and the corresponding outgoing edits in one transaction.
export async function writeSnapshot(
  snapshot: CachedSnapshot | null,
  changes: OutboxChange[] = [],
): Promise<void> {
  const db = await openDb()
  if (!db) {
    if (snapshot) memKv.set(snapshot.user_id, snapshot)
    for (const change of changes) memOutbox.set(change.change_id, change)
    return
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['snapshots', 'outbox'], 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Yerel kayıt başarısız.'))
    try {
      if (snapshot) tx.objectStore('snapshots').put(snapshot)
      for (const change of changes) tx.objectStore('outbox').put(change)
    } catch (error) {
      tx.abort()
      reject(error)
    }
  })
}

// IndexedDB returns ties in random UUID order. Apply period and frequency
// changes before checking a day's eligibility, and undo marks before adding.
function compareChanges(a: OutboxChange, b: OutboxChange) {
  const order = (c: OutboxChange) => (c.entity !== 'log' ? 0 : c.data.done ? 2 : 1)
  return a.client_updated_at.localeCompare(b.client_updated_at) || order(a) - order(b)
}

export async function listOutbox(userId: string): Promise<OutboxChange[]> {
  const db = await openDb()
  if (!db) {
    return Array.from(memOutbox.values())
      .filter((c) => c.user_id === userId)
      .sort(compareChanges)
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readonly')
    const idx = tx.objectStore('outbox').index('by_user')
    const req = idx.getAll(userId)
    req.onsuccess = () => {
      const items = (req.result as OutboxChange[]) ?? []
      items.sort(compareChanges)
      resolve(items)
    }
    req.onerror = () => reject(req.error)
  })
}

export async function removeOutboxItems(changeIds: string[]): Promise<void> {
  if (!changeIds.length) return
  const db = await openDb()
  if (!db) {
    for (const id of changeIds) memOutbox.delete(id)
    return
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readwrite')
    const store = tx.objectStore('outbox')
    for (const id of changeIds) store.delete(id)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Yerel kayıt başarısız.'))
  })
}

export async function clearUserCache(userId: string): Promise<void> {
  const items = await listOutbox(userId)
  await removeOutboxItems(items.map((i) => i.change_id))
  const db = await openDb()
  if (!db) {
    memKv.delete(userId)
    return
  }
  return new Promise((resolve) => {
    const tx = db.transaction('snapshots', 'readwrite')
    tx.objectStore('snapshots').delete(userId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}
