/**
 * 앱을 닫아도 오는 경기 알림(웹 푸시)을 보내는 서버 함수예요 (주소: /api/push).
 *
 * - GET: 휴대폰이 알림을 구독할 때 쓰는 공개 키를 알려 줘요.
 * - POST { id, token }: Supabase가 5분마다(pg_cron) 보낼 때가 된 알림의 번호와 비밀표를 보내요.
 *   이 함수는 그 번호·비밀표로 Supabase에서 알림 내용을 받아(push_job) 휴대폰에 보내고, 보냈다고 표시해요(push_done).
 *   비밀표가 맞아야만 내용을 받을 수 있어서, 아무나 이 주소로 알림을 보낼 수 없어요.
 *
 * 필요한 Vercel 환경변수: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (+ 계정 연동에서 넣은 VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY)
 */
import { sendNotification, setVapidDetails } from 'web-push'
import { loadLineup, type LineupTeam } from './_espn.js'

const env = (name: string) => (process.env[name] ?? '').trim()

function supabaseConfig(): { url: string; key: string } | null {
  let url = env('VITE_SUPABASE_URL') || env('SUPABASE_URL')
  let key = env('VITE_SUPABASE_PUBLISHABLE_KEY') || env('VITE_SUPABASE_ANON_KEY') || env('SUPABASE_ANON_KEY')
  // 앱과 똑같이, 주소·키가 바뀌어 들어 있거나 /rest/v1/이 붙어 있어도 고쳐요.
  if (url && key && !url.startsWith('http') && key.startsWith('http')) [url, key] = [key, url]
  url = url.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
  return url && key ? { url, key } : null
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const config = supabaseConfig()
  if (!config) throw new Error('supabase-not-configured')
  const response = await fetch(`${config.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`rpc-${name}-${response.status}`)
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}

interface MatchInfo {
  competition: string
  home: string
  away: string
  homeKo?: string
  awayKo?: string
  favoriteKo?: string
  kickoff: string
}

interface PushJob {
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } }
  kind: 'lineup' | 'kickoff'
  match: MatchInfo
  kickoff: string
}

function kstTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function lineupUrl(match: MatchInfo): string {
  const params = new URLSearchParams({
    competition: match.competition,
    home: match.home,
    away: match.away,
    kickoff: match.kickoff,
  })
  return `/lineup?${params.toString()}`
}

function lastName(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts[parts.length - 1] ?? name
}

function lineupSummary(team: LineupTeam | undefined): string {
  if (!team) return ''
  const names = team.starters.slice(1).map((player) => lastName(player.name))
  return `${team.formation ? `${team.formation} · ` : ''}${names.join(', ')}`
}

type Message = { title: string; body: string; url: string; tag: string }

/** 보낼 내용을 만들어요. 라인업이 아직이면 'wait'(다음 차례에 다시), 끝내 없으면 'skip'. */
async function buildMessage(job: PushJob, now: number): Promise<Message | 'wait' | 'skip'> {
  const { match } = job
  const homeKo = match.homeKo || match.home
  const awayKo = match.awayKo || match.away
  const kickoffMs = Date.parse(job.kickoff)
  const tag = `matchday-${job.kind}-${match.home}-${match.away}-${job.kickoff.slice(0, 10)}`

  if (job.kind === 'kickoff') {
    const minutes = Math.max(0, Math.round((kickoffMs - now) / 60000))
    return {
      title: `⚽ ${homeKo} vs ${awayKo}`,
      body:
        minutes > 0
          ? `${minutes}분 뒤 킥오프! (${kstTime(job.kickoff)}) 경기 끝나면 매치데이에 기록해요.`
          : '지금 킥오프! 경기 끝나면 매치데이에 기록해요.',
      url: '/',
      tag,
    }
  }

  let lineup = null
  try {
    lineup = await loadLineup(match)
  } catch {
    lineup = null
  }
  if (!lineup?.announced) {
    // 킥오프 10분 전까지는 5분마다 다시 확인해요. 그때까지 안 나오면 보내지 않아요.
    return now < kickoffMs - 10 * 60000 ? 'wait' : 'skip'
  }
  const favoriteSide =
    match.favoriteKo && match.favoriteKo === awayKo ? 'away' : 'home'
  const team = lineup.teams.find((item) => item.side === favoriteSide)
  const teamKo = favoriteSide === 'away' ? awayKo : homeKo
  return {
    title: `📋 ${teamKo} 라인업이 나왔어요`,
    body: `${homeKo} vs ${awayKo} (${kstTime(job.kickoff)})\n${lineupSummary(team)}`,
    url: lineupUrl(match),
    tag,
  }
}

export function GET(): Response {
  const publicKey = env('VAPID_PUBLIC_KEY')
  // 설정이 덜 됐어도 200으로 무엇이 빠졌는지 알려 줘요(점검하기 쉽게).
  const missing = [
    ...(publicKey ? [] : ['VAPID_PUBLIC_KEY']),
    ...(env('VAPID_PRIVATE_KEY') ? [] : ['VAPID_PRIVATE_KEY']),
    ...(supabaseConfig() ? [] : ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']),
  ]
  return json(missing.length > 0 ? { publicKey: null, missing } : { publicKey, missing: [] })
}

export async function POST(request: Request): Promise<Response> {
  const publicKey = env('VAPID_PUBLIC_KEY')
  const privateKey = env('VAPID_PRIVATE_KEY')
  if (!publicKey || !privateKey) return json({ error: 'not-configured' }, 503)

  const input = (await request.json().catch(() => null)) as { id?: unknown; token?: unknown } | null
  const id = typeof input?.id === 'string' ? input.id : ''
  const token = typeof input?.token === 'string' ? input.token : ''
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(token)) return json({ error: 'bad-request' }, 400)

  try {
    const rows = await rpc<PushJob[] | PushJob | null>('push_job', { p_id: id, p_token: token })
    const job = Array.isArray(rows) ? rows[0] : rows
    if (!job?.subscription?.endpoint) return json({ status: 'gone' })

    const message = await buildMessage(job, Date.now())
    if (message === 'wait') return json({ status: 'wait' })
    if (message === 'skip') {
      await rpc('push_done', { p_id: id, p_token: token, p_gone: false })
      return json({ status: 'skipped' })
    }

    setVapidDetails(env('VAPID_SUBJECT') || 'https://matchday-zeta-five.vercel.app', publicKey, privateKey)
    let gone = false
    try {
      await sendNotification(job.subscription, JSON.stringify(message), { TTL: 60 * 60, urgency: 'high' })
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode
      // 404·410: 그 기기가 알림 구독을 끊었어요(앱 삭제·권한 끔). 그 기기 알림은 지워요.
      if (statusCode === 404 || statusCode === 410) gone = true
      else throw error
    }
    await rpc('push_done', { p_id: id, p_token: token, p_gone: gone })
    return json({ status: gone ? 'gone' : 'sent' })
  } catch (error) {
    console.warn('[push] 보내기 실패', id, error)
    return json({ error: 'failed' }, 502)
  }
}
