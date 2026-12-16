import type { SupabaseClient } from '@supabase/supabase-js'

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const rawKey = ((import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined)?.trim()

// 주소와 키를 서로 바꿔 넣었거나 주소 끝에 /rest/v1/ 이 붙어 있어도 알아서 고쳐요.
const swapped = Boolean(rawUrl && rawKey && !rawUrl.startsWith('http') && rawKey.startsWith('http'))
const url = (swapped ? rawKey : rawUrl)?.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
const key = swapped ? rawUrl : rawKey

/** Vercel(또는 .env.local)에 Supabase 주소·키가 들어 있으면 true */
export const isAccountConfigured = Boolean(url?.trim() && key?.trim())

/** 로그인 정보가 저장되는 localStorage 키 */
export const AUTH_STORAGE_KEY = 'matchday-auth'

let clientPromise: Promise<SupabaseClient | null> | null = null

/**
 * Supabase는 로그인할 때만 필요해서, 처음 부를 때 따로 내려받아요.
 * 그래서 로그인하지 않는 사람은 앱이 무거워지지 않아요.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!isAccountConfigured) return Promise.resolve(null)
  clientPromise ??= import('@supabase/supabase-js')
    .then(({ createClient }) =>
      createClient(url!, key!, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: AUTH_STORAGE_KEY,
        },
      }),
    )
    .catch((error: unknown) => {
      console.error('Failed to load Supabase.', error)
      clientPromise = null
      return null
    })
  return clientPromise
}

/** 저장된 로그인 정보가 있거나, 메일 링크로 막 돌아온 경우 */
export function hasAuthHint(): boolean {
  if (!isAccountConfigured) return false
  try {
    if (localStorage.getItem(AUTH_STORAGE_KEY)) return true
  } catch {
    // 무시
  }
  const { hash, search } = window.location
  return (
    hash.includes('access_token=') ||
    hash.includes('error_description=') ||
    search.includes('code=')
  )
}
