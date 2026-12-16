/**
 * 경기 라인업을 돌려주는 서버 함수예요 (주소: /api/lineup?competition=EPL&kickoff=...&home=...&away=...).
 *
 * TheSportsDB 무료 키는 라인업을 한 경기에 5명만 줘서, 키 없이 쓸 수 있는 ESPN 경기 정보에서 가져와요.
 * ESPN 공식 공개 API는 아니어서 언젠가 막힐 수 있어요. 그때 앱은 "불러오지 못했어요"를 보여 줘요.
 */
import { ESPN_LEAGUES, loadLineup } from './_espn.js'

function json(body: unknown, status = 200, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control':
        cacheSeconds > 0 ? `public, max-age=60, s-maxage=${cacheSeconds}, stale-while-revalidate=300` : 'no-store',
    },
  })
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const query = {
    competition: params.get('competition') ?? '',
    home: (params.get('home') ?? '').slice(0, 80),
    away: (params.get('away') ?? '').slice(0, 80),
    kickoff: params.get('kickoff') ?? '',
  }
  if (!ESPN_LEAGUES[query.competition] || !query.home || !query.away || !Number.isFinite(Date.parse(query.kickoff))) {
    return json({ error: 'bad-request' }, 400)
  }
  try {
    const body = await loadLineup(query)
    if (!body) return json({ error: 'not-found' }, 404, 600)
    // 라인업이 나왔으면 경기 중엔 1분, 끝난 뒤엔 하루 동안 같은 응답을 써요. 아직이면 2분마다 다시 봐요.
    const cache = body.state === 'post' && body.announced ? 86400 : body.state === 'in' ? 60 : 120
    return json(body, 200, cache)
  } catch (error) {
    console.warn('[lineup] ESPN 불러오기 실패', query, error)
    return json({ error: 'network' }, 502)
  }
}
