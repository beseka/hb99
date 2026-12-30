import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js'
import type { Database, Json } from './database.types'

export type { Database, Json } from './database.types'
export type { Session, User }
export type MandalaSupabaseClient = SupabaseClient<Database>

export function createMandalaClient(url: string, anonKey: string): MandalaSupabaseClient {
  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  })
}
