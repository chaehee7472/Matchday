/**
 * 뉴스 기사 본문을 앱 안에서 읽을 수 있게 꺼내 주는 서버 함수예요 (주소: /api/article?u=기사주소).
 *
 * 아무 사이트나 대신 열어 주는 통로가 되지 않도록, 뉴스 탭에서 쓰는 매체 주소만 열어요.
 * 본문은 문단 글자만 꺼내요(광고·관련 기사·사진 설명은 뺌). 못 꺼내면 앱은 원문 링크를 보여 줘요.
 */

const ALLOWED_HOSTS = [
  'bbc.co.uk',
  'bbc.com',
  'theguardian.com',
  'football.london',
  'liverpoolecho.co.uk',
  'manchestereveningnews.co.uk',
  'chroniclelive.co.uk',
  'birminghammail.co.uk',
  'football-espana.net',
  'football-italia.net',
]

export function isAllowedArticleUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false
    const host = url.hostname.toLowerCase()
    return ALLOWED_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))
  } catch {
    return false
  }
}

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—',
  ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', pound: '£', euro: '€',
}

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value =
        code[1] === 'x' || code[1] === 'X'
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10)
      return Number.isFinite(value) && value > 0 && value < 0x110000 ? String.fromCodePoint(value) : match
    }
    return NAMED[code.toLowerCase()] ?? match
  })
}

function textOf(html: string): string {
  return decode(html.replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

/** 문단으로 보기 어려운 것(광고 문구, 구독 안내, 사진 출처 등) */
const NOISE = [
  /^(advertisement|sign up|subscribe|read more|related|follow us|click here|join us)/i,
  /^(getty images|photograph:|image:|picture:|credit:)/i,
  /(newsletter|cookies?|privacy notice|terms and conditions|whatsapp community|google news|sign up to our)/i,
  /^(more on this story|watch:|listen:|read:|also read|related topics)/i,
]

function isNoise(text: string): boolean {
  return text.length < 25 || NOISE.some((pattern) => pattern.test(text))
}

function removeBlocks(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|figure|figcaption|aside|nav|footer|form|button|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
}

function paragraphsIn(html: string): string[] {
  const out: string[] = []
  for (const match of html.matchAll(/<(p|h2)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = textOf(match[2])
    if (!isNoise(text)) out.push(match[1].toLowerCase() === 'h2' ? `## ${text}` : text)
  }
  // 소제목만 남고 문단이 없는 경우를 막아요.
  return out.filter((text, index) => !text.startsWith('## ') || (out[index + 1] && !out[index + 1].startsWith('## ')))
}

function jsonLdBody(html: string): { body: string; headline?: string; image?: string } | null {
  for (const match of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed: unknown = JSON.parse(match[1].trim())
      const queue: unknown[] = [parsed]
      while (queue.length > 0) {
        const node = queue.shift()
        if (Array.isArray(node)) {
          queue.push(...node)
          continue
        }
        if (!node || typeof node !== 'object') continue
        const record = node as Record<string, unknown>
        if (Array.isArray(record['@graph'])) queue.push(...record['@graph'])
        if (typeof record.articleBody === 'string' && record.articleBody.length > 200) {
          const image = record.image
          const imageUrl =
            typeof image === 'string'
              ? image
              : Array.isArray(image) && typeof image[0] === 'string'
                ? image[0]
                : image && typeof image === 'object' && typeof (image as { url?: unknown }).url === 'string'
                  ? (image as { url: string }).url
                  : undefined
          return {
            body: record.articleBody,
            headline: typeof record.headline === 'string' ? record.headline : undefined,
            image: imageUrl,
          }
        }
      }
    } catch {
      // JSON이 깨진 블록은 건너뛰어요.
    }
  }
  return null
}

function meta(html: string, name: string): string | undefined {
  const tag = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i').exec(html)?.[0]
  const content = tag ? /content=["']([^"']*)["']/i.exec(tag)?.[1] : undefined
  return content ? decode(content) : undefined
}

/** 본문이 들어 있을 만한 영역을 매체별로 먼저 찾고, 없으면 <article>, 그래도 없으면 페이지 전체 */
function mainRegion(html: string, host: string): string {
  const candidates: RegExp[] = []
  if (host.includes('theguardian.com')) {
    candidates.push(/<div[^>]+(?:id=["']maincontent["']|data-gu-name=["']body["'])[^>]*>([\s\S]*?)<\/main>/i)
  }
  if (host.includes('bbc.')) candidates.push(/<article\b[^>]*>([\s\S]*?)<\/article>/i)
  candidates.push(/<div[^>]+class=["'][^"']*(?:article-body|entry-content|article-content|post-content|td-post-content)[^"']*["'][^>]*>([\s\S]*)/i)
  candidates.push(/<article\b[^>]*>([\s\S]*?)<\/article>/i)
  for (const pattern of candidates) {
    const region = pattern.exec(html)?.[1]
    if (region && paragraphsIn(region).length >= 3) return region
  }
  return html
}

export function extractArticle(html: string, pageUrl: string) {
  const host = new URL(pageUrl).hostname
  const cleaned = removeBlocks(html)
  let paragraphs = paragraphsIn(mainRegion(cleaned, host))
  const ld = jsonLdBody(html)
  if (ld) {
    const ldParagraphs = decode(ld.body)
      .split(/\n+|(?<=[.!?”"])\s{2,}/)
      .map((text) => text.replace(/\s+/g, ' ').trim())
      .filter((text) => !isNoise(text))
    const ldLength = ldParagraphs.join('').length
    const htmlLength = paragraphs.join('').length
    // JSON-LD 본문이 문단 구분 없이 한 덩어리면 HTML 문단을 더 믿어요.
    if (ldParagraphs.length >= 3 && ldLength > htmlLength * 0.8) paragraphs = ldParagraphs
    else if (paragraphs.length < 3 && ldLength > htmlLength) paragraphs = ldParagraphs
  }
  // 끝에 붙는 홍보 줄("Get the latest on…")처럼 문장으로 끝나지 않는 짧은 줄은 떼요.
  while (paragraphs.length > 0) {
    const last = paragraphs[paragraphs.length - 1]
    if (last.startsWith('## ') || (last.length < 90 && !/[.!?”"')]$/.test(last))) paragraphs.pop()
    else break
  }
  // 같은 문단이 두 번 나오는 페이지가 있어 한 번만 남겨요.
  const seen = new Set<string>()
  paragraphs = paragraphs.filter((text) => (seen.has(text) ? false : (seen.add(text), true))).slice(0, 80)
  const title = meta(html, 'og:title') ?? ld?.headline ?? textOf(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '')
  const image = meta(html, 'og:image') ?? ld?.image ?? null
  const author = meta(html, 'author') ?? meta(html, 'article:author') ?? null
  return {
    title,
    image: image && /^https:\/\//.test(image) ? image : null,
    author: author && !/^https?:/.test(author) ? author : null,
    paragraphs,
  }
}

function json(body: unknown, status = 200, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control':
        cacheSeconds > 0 ? `public, max-age=600, s-maxage=${cacheSeconds}, stale-while-revalidate=86400` : 'no-store',
    },
  })
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const encoded = params.get('b')
  // 점검용: 뉴스 목록에서 n번째 기사를 골라 본문을 꺼내 봐요. (?pick=team:토트넘&n=0&src=가디언)
  const pick = params.get('pick')
  if (pick) {
    const listResponse = await fetch(new URL(`/api/news?scope=${encodeURIComponent(pick)}`, request.url))
    const list = (await listResponse.json()) as { items?: Array<{ link: string; source: string }> }
    const source = params.get('only') ?? params.get('src')
    const pool = (list.items ?? []).filter((item) => !source || item.link.includes(source))
    const chosen = pool[Number(params.get('n') ?? 0)]
    if (!chosen) return json({ error: 'pick-empty' })
    params.set('u', chosen.link)
  }
  const target =
    params.get('u') ??
    params.get('url') ??
    (encoded ? Buffer.from(encoded, 'base64url').toString('utf8') : '')
  if (!isAllowedArticleUrl(target)) return json({ error: 'not-allowed', target: target.slice(0, 200) })
  try {
    const response = await fetch(target, {
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-GB,en;q=0.9',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
    })
    if (!response.ok) return json({ error: `http-${response.status}` })
    if (!isAllowedArticleUrl(response.url || target)) {
      return json({ error: 'not-allowed', finalUrl: response.url })
    }
    const html = await response.text()
    const article = extractArticle(html, response.url || target)
    if (article.paragraphs.length === 0) {
      return json({
        error: 'no-body',
        ...article,
        paragraphs: [],
        status: response.status,
        sample: html.slice(0, 400),
      })
    }
    return json({ url: target, ...article }, 200, 3600)
  } catch (error) {
    console.warn('[article] 본문 가져오기 실패', target, error)
    return json({ error: 'network', detail: String(error).slice(0, 120) })
  }
}
