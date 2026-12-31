import { useVisit } from '@mandala/ui/Visits'
import { supabase } from './supabase'

export const measure = !!supabase && import.meta.env.VITE_ANALYTICS === 'true'

const pages: Record<string, string> = {
  '/': 'overview',
  '/pano': 'board',
  '/bugun': 'today',
  '/analizler': 'analysis',
  '/kurulum': 'setup',
  '/giris': 'login',
  '/kayit': 'signup',
  '/hesap-hazir': 'ready',
}
function send(visitor: string, page: string) {
  void supabase?.rpc('record_visit', { p_visitor: visitor, p_page: page }).then(
    () => {},
    () => {},
  )
}

export function useAppVisit(path: string) {
  useVisit(measure ? pages[path] : undefined, send)
}
