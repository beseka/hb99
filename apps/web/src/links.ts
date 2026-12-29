import { origin } from '@mandala/config'
export const appUrl = origin(import.meta.env.PUBLIC_APP_URL, import.meta.env.PROD, 'app')
