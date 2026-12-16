/**
 * 뉴스 번역 서버 함수예요 (Vercel 함수, 주소: /api/translate).
 *
 * DeepL 키(Vercel 환경변수 DEEPL_API_KEY)가 있으면 DeepL로, 없으면 키 없이 쓰는
 * 구글 번역 웹 주소(translate.googleapis.com, client=gtx)로 번역해요.
 * 구글 쪽은 공식 API가 아니라 언젠가 막힐 수 있어요. 그때는 DeepL 키를 넣으면 돼요.
 * 키는 서버에만 있고 브라우저로는 절대 보내지 않아요.
 *
 *   GET  /api/translate            → { enabled: true, engine: 'deepl' | 'google' }
 *   POST /api/translate { texts }  → { translations: string[] }
 */

const MAX_TEXTS = 50
const MAX_TOTAL_CHARS = 12000

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function getKey(): string {
  return (process.env.DEEPL_API_KEY ?? '').trim()
}

/** 무료 키는 끝이 ":fx" 예요. 무료·유료는 주소가 달라요. */
export function deeplEndpoint(key: string): string {
  return key.endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate'
}

export async function GET(request: Request): Promise<Response> {
  const engine = getKey() ? 'deepl' : 'google'
  // 점검용: /api/translate?check=1 이면 짧은 문장을 실제로 번역해 봐요.
  if (new URL(request.url).searchParams.get('check') === '1' && engine === 'google') {
    try {
      const [sample] = await googleTranslate(['Why it matters'])
      return json({ enabled: true, engine, sample })
    } catch (error) {
      return json({ enabled: true, engine, sample: null, problem: String(error).slice(0, 80) })
    }
  }
  return json({ enabled: true, engine })
}

const GOOGLE_CHUNK_CHARS = 1500

async function googleTranslateOne(text: string): Promise<string> {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ko&dt=t&q=' +
    encodeURIComponent(text)
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MatchdayNewsReader/1.0)' },
    signal: AbortSignal.timeout(8000),
  })
  if (response.status === 429) throw new Error('quota')
  if (!response.ok) throw new Error(`google-${response.status}`)
  const data = (await response.json()) as unknown
  const segments = Array.isArray(data) && Array.isArray(data[0]) ? (data[0] as unknown[]) : []
  return segments
    .map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''))
    .join('')
}

/** 여러 글을 줄바꿈으로 묶어 한 번에 보내고, 줄 수가 안 맞으면 하나씩 다시 보내요. */
export async function googleTranslate(texts: string[]): Promise<string[]> {
  const flat = texts.map((text) => text.replace(/\s*\n\s*/g, ' ').trim())
  const chunks: number[][] = []
  let current: number[] = []
  let size = 0
  flat.forEach((text, index) => {
    if (current.length > 0 && size + text.length > GOOGLE_CHUNK_CHARS) {
      chunks.push(current)
      current = []
      size = 0
    }
    current.push(index)
    size += text.length + 1
  })
  if (current.length > 0) chunks.push(current)

  const result = [...flat]
  await Promise.all(
    chunks.map(async (indexes) => {
      const joined = await googleTranslateOne(indexes.map((index) => flat[index]).join('\n'))
      const lines = joined.split('\n').map((line) => line.trim())
      if (lines.length === indexes.length) {
        indexes.forEach((index, position) => {
          result[index] = lines[position] || flat[index]
        })
        return
      }
      for (const index of indexes) {
        result[index] = (await googleTranslateOne(flat[index])).trim() || flat[index]
      }
    }),
  )
  return result
}

export async function POST(request: Request): Promise<Response> {
  const key = getKey()

  let texts: unknown
  try {
    texts = ((await request.json()) as { texts?: unknown }).texts
  } catch {
    return json({ error: 'bad-request' }, 400)
  }
  if (
    !Array.isArray(texts) ||
    texts.length === 0 ||
    texts.length > MAX_TEXTS ||
    !texts.every((text) => typeof text === 'string')
  ) {
    return json({ error: 'bad-request' }, 400)
  }
  const total = (texts as string[]).reduce((sum, text) => sum + text.length, 0)
  if (total > MAX_TOTAL_CHARS) return json({ error: 'too-long' }, 413)

  if (!key) {
    try {
      return json({ translations: await googleTranslate(texts as string[]), engine: 'google' })
    } catch (error) {
      console.warn('[translate] 구글 번역 실패', error)
      const quota = error instanceof Error && error.message === 'quota'
      return json({ error: quota ? 'busy' : 'network' }, quota ? 429 : 502)
    }
  }

  try {
    const response = await fetch(deeplEndpoint(key), {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: texts, target_lang: 'KO' }),
      signal: AbortSignal.timeout(10000),
    })
    if (response.status === 456) return json({ error: 'quota' }, 429)
    if (response.status === 403) return json({ error: 'bad-key' }, 502)
    if (!response.ok) return json({ error: `deepl-${response.status}` }, 502)
    const data = (await response.json()) as { translations?: Array<{ text?: string }> }
    const translations = (data.translations ?? []).map((item) => item.text ?? '')
    if (translations.length !== texts.length) return json({ error: 'deepl-shape' }, 502)
    return json({ translations, engine: 'deepl' })
  } catch (error) {
    console.warn('[translate] DeepL 요청 실패', error)
    return json({ error: 'network' }, 502)
  }
}
