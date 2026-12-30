import { createMandalaClient, type MandalaSupabaseClient } from '@mandala/supabase'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const hasBackend = Boolean(url && anonKey)
export const supabase: MandalaSupabaseClient | null = hasBackend ? createMandalaClient(url!, anonKey!) : null
