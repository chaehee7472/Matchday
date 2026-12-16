import type { Journalist, NewsLeagueId, NewsScope } from '../constants/news'
import { NEWS_LEAGUES, scopeParam } from '../constants/news'

export interface NewsItem {
  title: string
  link: string
  summary: string
  publishedAt: string | null
  image: string | null
  source: string
}

export interface NewsResult {
  items: NewsItem[]
  sources: Array<{ name: string; ok: boolean }>
  fetchedAt: string
}

const NEWS_CACHE_PREFIX = 'matchday:news-cache:'
const NEWS_CACHE_MS = 10 * 60 * 1000
const PREFS_KEY = 'matchday:news'
const TRANSLATION_KEY = 'matchday:news-ko'
const TRANSLATION_LIMIT = 600

function readJson<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    // 저장 공간이 없으면 캐시만 건너뛰어요.
  }
}

function isNewsItem(value: unknown): value is NewsItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.title === 'string' &&
    typeof item.link === 'string' &&
    /^https?:\/\//.test(item.link) &&
    typeof item.source === 'string'
  )
}

export function getCachedNews(scope: NewsScope): NewsResult | null {
  const cached = readJson<{ at: number; data: NewsResult } | null>(
    sessionStorage,
    NEWS_CACHE_PREFIX + scopeParam(scope),
    null,
  )
  if (!cached || Date.now() - cached.at > NEWS_CACHE_MS) return null
  return cached.data
}

export async function fetchNews(scope: NewsScope, force = false): Promise<NewsResult> {
  if (!force) {
    const cached = getCachedNews(scope)
    if (cached) return cached
  }
  const response = await fetch(`/api/news?scope=${encodeURIComponent(scopeParam(scope))}`, {
    signal: AbortSignal.timeout(15000),
  })
  const data = (await response.json().catch(() => null)) as Partial<NewsResult> | null
  if (!response.ok || !data || !Array.isArray(data.items)) {
    throw new Error(`news ${response.status}`)
  }
  const result: NewsResult = {
    items: data.items.filter(isNewsItem).map((item) => ({
      ...item,
      summary: typeof item.summary === 'string' ? item.summary : '',
      image: typeof item.image === 'string' && item.image.startsWith('https://') ? item.image : null,
      publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt : null,
    })),
    sources: Array.isArray(data.sources) ? data.sources : [],
    fetchedAt: typeof data.fetchedAt === 'string' ? data.fetchedAt : new Date().toISOString(),
  }
  writeJson(sessionStorage, NEWS_CACHE_PREFIX + scopeParam(scope), { at: Date.now(), data: result })
  return result
}

/** "3시간 전", "어제", "12월 14일" 처럼 짧게 */
export function formatNewsTime(iso: string | null, now = Date.now()): string {
  if (!iso) return ''
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return ''
  const minutes = Math.max(0, Math.round((now - time) / 60000))
  if (minutes < 1) return '방금'
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.round(hours / 24)
  if (days === 1) return '어제'
  if (days < 7) return `${days}일 전`
  const date = new Date(time)
  return `${date.getMonth() + 1}월 ${date.getDate()}일`
}

// ---------------------------------------------------------------------------
// 번역
// ---------------------------------------------------------------------------

export type TranslateStatus = 'unknown' | 'enabled' | 'disabled'
export type TranslateEngine = 'deepl' | 'google'

let translateStatus: Promise<{ status: TranslateStatus; engine: TranslateEngine }> | null = null

/** 번역을 쓸 수 있는지, 어떤 번역기인지 물어봐요. (키 자체는 절대 오지 않아요) */
export function checkTranslateEnabled(): Promise<{
  status: TranslateStatus
  engine: TranslateEngine
}> {
  translateStatus ??= fetch('/api/translate', { signal: AbortSignal.timeout(8000) })
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { enabled?: unknown; engine?: unknown } | null) => ({
      status: data?.enabled === true ? ('enabled' as const) : ('disabled' as const),
      engine: data?.engine === 'deepl' ? ('deepl' as const) : ('google' as const),
    }))
    .catch(() => {
      translateStatus = null
      return { status: 'disabled' as const, engine: 'google' as const }
    })
  return translateStatus
}

export class TranslateError extends Error {
  readonly reason: string

  constructor(reason: string) {
    super(reason)
    this.reason = reason
  }
}

function loadTranslations(): Record<string, string> {
  return readJson<Record<string, string>>(localStorage, TRANSLATION_KEY, {})
}

export function getCachedTranslation(text: string): string | undefined {
  return loadTranslations()[text]
}

export function getTranslationCache(): Record<string, string> {
  return loadTranslations()
}

/** 아직 번역 안 한 글만 서버로 보내고, 결과는 기기에 저장해 두어 다시 쓰지 않아요. */
export async function translateTexts(texts: string[]): Promise<Record<string, string>> {
  const cache = loadTranslations()
  const missing = [...new Set(texts.filter((text) => text && !cache[text]))]
  // 한 번에 40개, 9천 자 안쪽으로 나눠 보내요(기사 본문은 문단이 길어요).
  const batches: string[][] = []
  for (const text of missing) {
    const last = batches[batches.length - 1]
    const size = last ? last.reduce((sum, item) => sum + item.length, 0) : 0
    if (!last || last.length >= 40 || size + text.length > 9000) batches.push([text])
    else last.push(text)
  }
  for (const batch of batches) {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: batch }),
      signal: AbortSignal.timeout(20000),
    })
    const data = (await response.json().catch(() => null)) as {
      translations?: unknown
      error?: string
    } | null
    if (!response.ok || !Array.isArray(data?.translations)) {
      throw new TranslateError(data?.error ?? `http-${response.status}`)
    }
    batch.forEach((text, index) => {
      const translated = (data.translations as unknown[])[index]
      if (typeof translated === 'string' && translated) cache[text] = translated
    })
  }
  // 오래된 번역부터 지워 용량을 지켜요.
  const entries = Object.entries(cache)
  const trimmed = entries.length > TRANSLATION_LIMIT ? entries.slice(-TRANSLATION_LIMIT) : entries
  writeJson(localStorage, TRANSLATION_KEY, Object.fromEntries(trimmed))
  return Object.fromEntries(texts.map((text) => [text, cache[text] ?? text]))
}

export function translateErrorMessage(reason: string): string {
  if (reason === 'no-key') return '지금은 번역에 연결할 수 없어요. 기사마다 "번역해서 열기"는 쓸 수 있어요.'
  if (reason === 'busy') return '번역 요청이 많아 잠깐 막혔어요. 조금 뒤 다시 눌러 주세요.'
  if (reason === 'quota') return '이번 달 무료 번역량을 다 썼어요. 다음 달에 다시 채워져요.'
  if (reason === 'bad-key') return '번역 키가 맞지 않아요. Vercel의 DEEPL_API_KEY 값을 확인해 주세요.'
  return '번역하지 못했어요. 잠시 뒤 다시 눌러 주세요.'
}

// ---------------------------------------------------------------------------
// 마지막으로 본 탭, 내가 더한 기자
// ---------------------------------------------------------------------------

export interface NewsPrefs {
  lastScope?: NewsScope
  /** 키(팀 이름 또는 league:xx)별로 내가 더한 기자 */
  customJournalists: Record<string, Journalist[]>
  /** 키별로 숨긴 기본 기자 아이디 */
  hiddenJournalists: Record<string, string[]>
  translated?: boolean
}

function isLeagueId(value: unknown): value is NewsLeagueId {
  return NEWS_LEAGUES.some((league) => league.id === value)
}

export function loadNewsPrefs(): NewsPrefs {
  const raw = readJson<Partial<NewsPrefs>>(localStorage, PREFS_KEY, {})
  const scope = raw.lastScope
  const lastScope =
    scope && isLeagueId(scope.league)
      ? scope.kind === 'team' && typeof scope.team === 'string'
        ? scope
        : scope.kind === 'league'
          ? scope
          : undefined
      : undefined
  return {
    lastScope,
    customJournalists:
      raw.customJournalists && typeof raw.customJournalists === 'object' ? raw.customJournalists : {},
    hiddenJournalists:
      raw.hiddenJournalists && typeof raw.hiddenJournalists === 'object' ? raw.hiddenJournalists : {},
    translated: raw.translated === true,
  }
}

export function saveNewsPrefs(prefs: NewsPrefs): void {
  writeJson(localStorage, PREFS_KEY, prefs)
}

/** "@AlasdairGold", "x.com/AlasdairGold", "https://twitter.com/AlasdairGold" 모두 아이디만 꺼내요. */
export function parseXHandle(input: string): string | null {
  const text = input.trim()
  const fromUrl = /(?:x|twitter)\.com\/(?:#!\/)?@?([A-Za-z0-9_]{1,15})/i.exec(text)
  const handle = fromUrl ? fromUrl[1] : text.replace(/^@/, '')
  return /^[A-Za-z0-9_]{1,15}$/.test(handle) ? handle : null
}

// ---------------------------------------------------------------------------
// 기사 본문 (앱 안 읽기)
// ---------------------------------------------------------------------------

export interface ArticleBody {
  title: string
  image: string | null
  author: string | null
  /** "## " 로 시작하면 소제목 */
  paragraphs: string[]
}

export type ArticleError = 'blocked' | 'no-body' | 'not-allowed' | 'network'

const ARTICLE_CACHE_PREFIX = 'matchday:news-article:'

export async function fetchArticle(url: string): Promise<ArticleBody> {
  const cached = readJson<ArticleBody | null>(sessionStorage, ARTICLE_CACHE_PREFIX + url, null)
  if (cached) return cached
  const response = await fetch(`/api/article?u=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(15000),
  })
  const data = (await response.json().catch(() => null)) as
    | (Partial<ArticleBody> & { error?: string })
    | null
  if (!response.ok || !data || data.error || !Array.isArray(data.paragraphs)) {
    const reason = data?.error
    throw new Error(
      reason === 'blocked' || reason === 'no-body' || reason === 'not-allowed' ? reason : 'network',
    )
  }
  const article: ArticleBody = {
    title: typeof data.title === 'string' ? data.title : '',
    image: typeof data.image === 'string' && data.image.startsWith('https://') ? data.image : null,
    author: typeof data.author === 'string' ? data.author : null,
    paragraphs: data.paragraphs.filter((text): text is string => typeof text === 'string'),
  }
  writeJson(sessionStorage, ARTICLE_CACHE_PREFIX + url, article)
  return article
}

export function articleErrorMessage(reason: string): string {
  if (reason === 'blocked') return '이 매체는 다른 곳에서 본문을 읽지 못하게 막아 두었어요. 요약만 보여 드릴게요.'
  if (reason === 'no-body') return '이 기사는 본문을 찾지 못했어요(영상·라이브 기사일 수 있어요).'
  if (reason === 'not-allowed') return '앱 안에서 읽을 수 없는 주소예요.'
  return '본문을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'
}
