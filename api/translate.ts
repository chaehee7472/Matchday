/**
 * 뉴스 번역 서버 함수예요 (Vercel 함수, 주소: /api/translate).
 *
 * DeepL 키는 Vercel 환경변수 DEEPL_API_KEY 에만 넣어요. 브라우저로는 절대 보내지 않아요.
 * 키가 없으면 { enabled: false } 를 돌려주고, 앱은 "번역해서 원문 열기"(구글 번역 웹)만 보여 줘요.
 *
 *   GET  /api/translate            → { enabled: true | false }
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

export function GET(): Response {
  return json({ enabled: getKey().length > 0 })
}

export async function POST(request: Request): Promise<Response> {
  const key = getKey()
  if (!key) return json({ error: 'no-key' }, 503)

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
    return json({ translations })
  } catch (error) {
    console.warn('[translate] DeepL 요청 실패', error)
    return json({ error: 'network' }, 502)
  }
}
