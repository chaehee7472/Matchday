export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'rateLimit'
  | 'http'
  | 'parse'
  | 'empty'

export class ApiError extends Error {
  readonly kind: ApiErrorKind

  constructor(
    kind: ApiErrorKind,
    message = `TheSportsDB request failed: ${kind}`,
  ) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
  }
}

interface FetchJsonOptions {
  timeoutMs?: number
}

export async function fetchJson<T>(
  url: string,
  { timeoutMs = 8000 }: FetchJsonOptions = {},
): Promise<T> {
  const controller = new AbortController()
  let timedOut = false
  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    let response: Response
    try {
      response = await fetch(url, { signal: controller.signal })
    } catch {
      throw new ApiError(timedOut ? 'timeout' : 'network')
    }

    if (response.status === 429) throw new ApiError('rateLimit')
    if (!response.ok) throw new ApiError('http')

    let data: unknown
    try {
      data = await response.json()
    } catch (error) {
      if (timedOut) throw new ApiError('timeout')
      throw new ApiError(error instanceof SyntaxError ? 'parse' : 'network')
    }

    if (typeof data === 'object' && data !== null && 'events' in data) {
      const events = (data as { events?: unknown }).events
      if (events === null || (Array.isArray(events) && events.length === 0)) {
        throw new ApiError('empty')
      }
    }

    return data as T
  } finally {
    clearTimeout(timeoutId)
  }
}

export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return '경기 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  }

  switch (error.kind) {
    case 'network':
      return '인터넷 연결을 확인하고 다시 시도해 주세요.'
    case 'timeout':
      return '응답이 늦어지고 있어요. 잠시 후 다시 시도해 주세요.'
    case 'rateLimit':
      return '잠시 후 다시 시도해 주세요(1분 정도)'
    case 'http':
      return '경기 정보를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.'
    case 'parse':
      return '경기 데이터를 읽을 수 없어요. 잠시 후 다시 시도해 주세요.'
    case 'empty':
      return '이 라운드 경기 정보가 아직 없어요'
  }
}
