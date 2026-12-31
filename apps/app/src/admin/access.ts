import { supabase } from '../lib/supabase'

export type Access = { access: 'denied' | 'outdated' | 'loading' | 'error' | 'signin' | 'ok' }

export async function checkAdminAccess(): Promise<Access> {
  if (!supabase) return { access: 'denied' }
  try {
    const result = await supabase.schema('api').rpc('admin_report', { p_report: 'check' })
    if (!result.error && result.data && typeof result.data === 'object' && 'access' in result.data) {
      const { access } = result.data
      if (access === 'verify' || access === 'setup') return { access: 'outdated' }
      if (access === 'ok' || access === 'signin' || access === 'denied') return { access }
    }
  } catch {
    // Do not display reports without a successful permission check.
  }
  return { access: 'error' }
}
