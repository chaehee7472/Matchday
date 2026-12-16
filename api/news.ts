/**
 * 뉴스 탭이 부르는 서버 함수예요 (Vercel 함수, 주소: /api/news).
 *
 * 브라우저는 다른 사이트의 RSS를 바로 읽을 수 없어서(CORS) 여기서 대신 읽어 와요.
 * 아무 주소나 읽어 주는 통로가 되지 않도록, 읽을 RSS 주소는 아래 목록에 있는 것만 써요.
 *
 *   /api/news?scope=league:pl      리그 전체 (pl | laliga | bundesliga | seriea | europe)
 *   /api/news?scope=team:토트넘     팀별
 *
 * 이 파일 하나로 동작하게 일부러 다른 파일을 불러오지 않아요.
 */

export interface NewsItem {
  title: string
  link: string
  summary: string
  publishedAt: string | null
  image: string | null
  source: string
}

interface FeedSource {
  name: string
  url: string
  /** true면 이 피드 글은 거르지 않고 전부 보여 줘요(그 팀·리그 전용 피드). */
  dedicated: boolean
}

// ---------------------------------------------------------------------------
// RSS·Atom 읽기 (라이브러리 없이 필요한 칸만 꺼내요)
// ---------------------------------------------------------------------------

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  pound: '£',
  euro: '€',
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value =
        code[1] === 'x' || code[1] === 'X'
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10)
      return Number.isFinite(value) && value > 0 && value < 0x110000
        ? String.fromCodePoint(value)
        : match
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match
  })
}

function unwrapCdata(text: string): string {
  return text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
}

function stripTags(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
}

export function cleanText(raw: string | undefined): string {
  if (!raw) return ''
  // 요약 HTML이 &lt;p&gt; 처럼 한 번 더 감싸여 오는 곳도 있어 두 번 풀어요.
  const once = decodeEntities(stripTags(unwrapCdata(raw)))
  return decodeEntities(stripTags(once))
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim()
}

function escapeTag(tag: string): string {
  return tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function tagContent(block: string, tag: string): string | undefined {
  const match = new RegExp(
    `<${escapeTag(tag)}(?:\\s[^>]*)?>([\\s\\S]*?)</${escapeTag(tag)}>`,
    'i',
  ).exec(block)
  return match?.[1]
}

function attr(tagText: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tagText)
  return match ? decodeEntities(match[1] ?? match[2] ?? '') : undefined
}

function openTags(block: string, tag: string): string[] {
  return block.match(new RegExp(`<${escapeTag(tag)}\\b[^>]*>`, 'gi')) ?? []
}

function pickImage(block: string): string | null {
  for (const tag of openTags(block, 'media:thumbnail')) {
    const url = attr(tag, 'url')
    if (url) return url
  }
  // 가디언은 크기별 media:content 를 여러 개 줘요. 목록 썸네일엔 500px 안쪽 가장 큰 걸 써요.
  const contents = openTags(block, 'media:content')
    .map((tag) => ({
      url: attr(tag, 'url'),
      width: Number(attr(tag, 'width') ?? 0),
      kind: attr(tag, 'medium') ?? attr(tag, 'type') ?? 'image',
    }))
    .filter((item) => item.url && /image/i.test(item.kind))
  if (contents.length > 0) {
    const small = contents.filter((item) => item.width > 0 && item.width <= 500)
    const pool = small.length > 0 ? small : contents
    pool.sort((a, b) => b.width - a.width)
    return pool[0].url ?? null
  }
  for (const tag of openTags(block, 'enclosure')) {
    const type = attr(tag, 'type') ?? ''
    const url = attr(tag, 'url')
    if (url && (/image/i.test(type) || /\.(jpe?g|png|webp)(\?|$)/i.test(url))) return url
  }
  const html = decodeEntities(
    unwrapCdata(tagContent(block, 'description') ?? tagContent(block, 'content:encoded') ?? ''),
  )
  const img = /<img\b[^>]*>/i.exec(html)
  const src = img ? attr(img[0], 'src') : undefined
  return src && /^https:\/\//i.test(src) ? src : null
}

function pickLink(block: string): string {
  const rssLink = cleanText(tagContent(block, 'link'))
  if (/^https?:\/\//i.test(rssLink)) return rssLink
  // Atom: <link rel="alternate" href="..."/>
  const links = openTags(block, 'link')
  const alternate =
    links.find((tag) => (attr(tag, 'rel') ?? 'alternate') === 'alternate') ?? links[0]
  const href = alternate ? attr(alternate, 'href') : undefined
  if (href) return href
  const guid = cleanText(tagContent(block, 'guid'))
  return /^https?:\/\//i.test(guid) ? guid : ''
}

function toIsoDate(raw: string | undefined): string | null {
  const text = cleanText(raw)
  if (!text) return null
  const time = Date.parse(text)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

export function parseFeed(xml: string, source: string): NewsItem[] {
  const blocks =
    xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? []
  const items: NewsItem[] = []
  for (const block of blocks) {
    const title = cleanText(tagContent(block, 'title'))
    const link = pickLink(block)
    if (!title || !/^https?:\/\//i.test(link)) continue
    const summary = cleanText(
      tagContent(block, 'description') ?? tagContent(block, 'summary') ?? tagContent(block, 'content'),
    )
    items.push({
      title,
      link,
      summary: summary.length > 320 ? `${summary.slice(0, 317).trimEnd()}…` : summary,
      publishedAt: toIsoDate(
        tagContent(block, 'pubDate') ??
          tagContent(block, 'published') ??
          tagContent(block, 'updated') ??
          tagContent(block, 'dc:date'),
      ),
      image: pickImage(block),
      source,
    })
  }
  return items
}

// ---------------------------------------------------------------------------
// 어디서 기사를 가져올지 (공신력 있는 현지 매체 위주)
// ---------------------------------------------------------------------------

const bbc = (path: string): FeedSource => ({
  name: 'BBC',
  url: `https://feeds.bbci.co.uk/sport/football/${path}`,
  dedicated: true,
})
const guardian = (path: string): FeedSource => ({
  name: '가디언',
  url: `https://www.theguardian.com/football/${path}/rss`,
  dedicated: true,
})
const reach = (name: string, host: string, path: string): FeedSource => ({
  name,
  url: `https://www.${host}/${path}?service=rss`,
  dedicated: true,
})
const footballLondon = (club: string) => reach('football.london', 'football.london', `${club}/`)
const general = (source: FeedSource): FeedSource => ({ ...source, dedicated: false })

/** 팀 이름이 안 붙은 큰 피드. 팀·리그 키워드로 걸러서 보태요. */
const GENERAL_FEEDS: readonly FeedSource[] = [
  general(bbc('rss.xml')),
  general({ name: '가디언', url: 'https://www.theguardian.com/football/rss', dedicated: false }),
]

type LeagueId = 'pl' | 'laliga' | 'bundesliga' | 'seriea' | 'europe'

interface LeagueConfig {
  feeds: FeedSource[]
  /** 큰 피드에서 이 리그 글을 고를 때 쓰는 낱말 */
  keywords: string[]
}

const LEAGUES: Record<LeagueId, LeagueConfig> = {
  pl: {
    feeds: [bbc('premier-league/rss.xml'), guardian('premierleague')],
    keywords: ['Premier League'],
  },
  laliga: {
    feeds: [
      guardian('laligafootball'),
      { name: 'Football España', url: 'https://www.football-espana.net/feed', dedicated: true },
      general(bbc('european/rss.xml')),
    ],
    keywords: ['La Liga', 'LaLiga'],
  },
  bundesliga: {
    feeds: [guardian('bundesligafootball'), general(bbc('european/rss.xml'))],
    keywords: ['Bundesliga'],
  },
  seriea: {
    feeds: [
      guardian('serieafootball'),
      { name: 'Football Italia', url: 'https://football-italia.net/feed/', dedicated: true },
      general(bbc('european/rss.xml')),
    ],
    keywords: ['Serie A'],
  },
  europe: {
    feeds: [
      bbc('champions-league/rss.xml'),
      guardian('championsleague'),
      guardian('uefa-europa-league'),
    ],
    keywords: ['Champions League', 'Europa League', 'Conference League'],
  },
}

interface TeamConfig {
  league: LeagueId
  /** 큰 피드에서 이 팀 글을 고를 때 쓰는 낱말 (대소문자 구분, 낱말 단위) */
  keywords: string[]
  feeds: FeedSource[]
}

const team = (
  league: LeagueId,
  keywords: string[],
  feeds: FeedSource[] = [],
): TeamConfig => ({ league, keywords, feeds })

const plTeam = (
  keywords: string[],
  bbcSlug: string,
  guardianSlug: string,
  local: FeedSource[] = [],
) => team('pl', keywords, [...local, bbc(`teams/${bbcSlug}/rss.xml`), guardian(guardianSlug)])

export const TEAMS: Record<string, TeamConfig> = {
  토트넘: plTeam(['Tottenham', 'Spurs'], 'tottenham-hotspur', 'tottenham-hotspur', [
    footballLondon('tottenham-hotspur-fc'),
  ]),
  아스널: plTeam(['Arsenal', 'Gunners'], 'arsenal', 'arsenal', [footballLondon('arsenal-fc')]),
  첼시: plTeam(['Chelsea'], 'chelsea', 'chelsea', [footballLondon('chelsea-fc')]),
  리버풀: plTeam(['Liverpool', 'Anfield'], 'liverpool', 'liverpool', [
    reach('리버풀 에코', 'liverpoolecho.co.uk', 'all-about/liverpool-fc'),
  ]),
  맨시티: plTeam(['Manchester City', 'Man City'], 'manchester-city', 'manchestercity', [
    reach('맨체스터 이브닝 뉴스', 'manchestereveningnews.co.uk', 'all-about/manchester-city-fc'),
  ]),
  맨유: plTeam(
    ['Manchester United', 'Man Utd', 'Man United', 'Old Trafford'],
    'manchester-united',
    'manchester-united',
    [reach('맨체스터 이브닝 뉴스', 'manchestereveningnews.co.uk', 'all-about/manchester-united-fc')],
  ),
  뉴캐슬: plTeam(['Newcastle'], 'newcastle-united', 'newcastleunited', [
    reach('크로니클 라이브', 'chroniclelive.co.uk', 'all-about/newcastle-united-fc'),
  ]),
  '애스턴 빌라': plTeam(['Aston Villa', 'Villa'], 'aston-villa', 'astonvilla', [
    reach('버밍엄 메일', 'birminghammail.co.uk', 'all-about/aston-villa-fc'),
  ]),
  웨스트햄: plTeam(['West Ham', 'Hammers'], 'west-ham-united', 'westhamunited', [
    footballLondon('west-ham-united-fc'),
  ]),
  브라이턴: plTeam(['Brighton'], 'brighton-and-hove-albion', 'brightonandhovealbion'),
  에버턴: plTeam(['Everton'], 'everton', 'everton', [
    reach('리버풀 에코', 'liverpoolecho.co.uk', 'all-about/everton-fc'),
  ]),
  풀럼: plTeam(['Fulham'], 'fulham', 'fulham', [footballLondon('fulham-fc')]),
  브렌트퍼드: plTeam(['Brentford'], 'brentford', 'brentford', [footballLondon('brentford-fc')]),
  '크리스털 팰리스': plTeam(['Crystal Palace', 'Palace'], 'crystal-palace', 'crystalpalace', [
    footballLondon('crystal-palace-fc'),
  ]),
  본머스: plTeam(['Bournemouth'], 'afc-bournemouth', 'bournemouth'),
  '노팅엄 포리스트': plTeam(['Nottingham Forest', 'Forest'], 'nottingham-forest', 'nottinghamforest'),
  울버햄프턴: plTeam(['Wolves', 'Wolverhampton'], 'wolverhampton-wanderers', 'wolves'),
  리즈: plTeam(['Leeds'], 'leeds-united', 'leedsunited'),
  번리: plTeam(['Burnley'], 'burnley', 'burnley'),
  선덜랜드: plTeam(['Sunderland'], 'sunderland', 'sunderland'),
  코번트리: plTeam(['Coventry'], 'coventry-city', 'coventrycity'),
  입스위치: plTeam(['Ipswich'], 'ipswich-town', 'ipswichtown'),
  '헐 시티': plTeam(['Hull City', 'Hull'], 'hull-city', 'hullcity'),

  '레알 마드리드': team('laliga', ['Real Madrid', 'Bernabéu', 'Bernabeu'], [guardian('realmadrid')]),
  바르셀로나: team('laliga', ['Barcelona', 'Barça', 'Barca'], [guardian('barcelona')]),
  '아틀레티코 마드리드': team('laliga', ['Atlético', 'Atletico'], [guardian('atleticomadrid')]),
  '레알 소시에다드': team('laliga', ['Real Sociedad']),
  비야레알: team('laliga', ['Villarreal']),
  세비야: team('laliga', ['Sevilla']),

  '바이에른 뮌헨': team('bundesliga', ['Bayern'], [guardian('bayernmunich')]),
  도르트문트: team('bundesliga', ['Dortmund'], [guardian('borussiadortmund')]),
  레버쿠젠: team('bundesliga', ['Leverkusen']),
  라이프치히: team('bundesliga', ['Leipzig']),
  슈투트가르트: team('bundesliga', ['Stuttgart']),
  프랑크푸르트: team('bundesliga', ['Frankfurt']),

  '인터 밀란': team('seriea', ['Inter Milan', 'Internazionale', 'Inter'], [guardian('inter')]),
  'AC 밀란': team('seriea', ['AC Milan', 'Milan'], [guardian('milan')]),
  유벤투스: team('seriea', ['Juventus', 'Juve'], [guardian('juventus')]),
  나폴리: team('seriea', ['Napoli'], [guardian('napoli')]),
  'AS 로마': team('seriea', ['Roma'], [guardian('roma')]),
  라치오: team('seriea', ['Lazio']),
  아탈란타: team('seriea', ['Atalanta']),
}

// ---------------------------------------------------------------------------
// 모으기
// ---------------------------------------------------------------------------

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function keywordMatcher(keywords: string[]): (item: NewsItem) => boolean {
  if (keywords.length === 0) return () => true
  const pattern = new RegExp(
    `(^|[^\\p{L}\\p{N}])(${keywords.map(escapeRegExp).join('|')})(?=$|[^\\p{L}\\p{N}])`,
    'u',
  )
  return (item) => pattern.test(`${item.title} ${item.summary}`)
}

export function resolveScope(
  scope: string,
): { feeds: FeedSource[]; keywords: string[] } | null {
  const [kind, ...rest] = scope.split(':')
  const id = rest.join(':')
  if (kind === 'league' && Object.hasOwn(LEAGUES, id)) {
    const league = LEAGUES[id as LeagueId]
    const teamKeywords = Object.values(TEAMS)
      .filter((config) => config.league === id)
      .flatMap((config) => config.keywords.slice(0, 1))
    return {
      feeds: league.feeds,
      keywords: [...league.keywords, ...teamKeywords],
    }
  }
  if (kind === 'team' && Object.hasOwn(TEAMS, id)) {
    const config = TEAMS[id]
    const leagueFeeds = LEAGUES[config.league].feeds.map(general)
    return {
      feeds: [...config.feeds, ...leagueFeeds, ...GENERAL_FEEDS],
      keywords: config.keywords,
    }
  }
  return null
}

function normalizeLink(link: string): string {
  try {
    const url = new URL(link)
    url.hash = ''
    url.search = ''
    return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}`
  } catch {
    return link
  }
}

export function mergeItems(lists: NewsItem[][], limit = 40): NewsItem[] {
  const seenLinks = new Set<string>()
  const seenTitles = new Set<string>()
  const merged: NewsItem[] = []
  for (const item of lists.flat()) {
    const linkKey = normalizeLink(item.link)
    const titleKey = item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
    if (seenLinks.has(linkKey) || seenTitles.has(titleKey)) continue
    seenLinks.add(linkKey)
    seenTitles.add(titleKey)
    merged.push(item)
  }
  merged.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  return merged.slice(0, limit)
}

async function fetchFeed(source: FeedSource): Promise<NewsItem[]> {
  const response = await fetch(source.url, {
    headers: {
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
      'User-Agent': 'Mozilla/5.0 (compatible; MatchdayNewsReader/1.0)',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(7000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const xml = await response.text()
  return parseFeed(xml, source.name)
}

function json(body: unknown, status = 200, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control':
        cacheSeconds > 0
          ? `public, max-age=120, s-maxage=${cacheSeconds}, stale-while-revalidate=3600`
          : 'no-store',
    },
  })
}

export async function GET(request: Request): Promise<Response> {
  const scope = new URL(request.url).searchParams.get('scope') ?? ''
  const resolved = resolveScope(scope)
  if (!resolved) return json({ error: 'unknown-scope' }, 400)

  // 같은 피드를 두 번 읽지 않게 주소로 묶어요. 전용 피드가 하나라도 있으면 거르지 않아요.
  const byUrl = new Map<string, FeedSource>()
  for (const feed of resolved.feeds) {
    const existing = byUrl.get(feed.url)
    if (!existing || (feed.dedicated && !existing.dedicated)) byUrl.set(feed.url, feed)
  }
  const feeds = [...byUrl.values()]
  const matches = keywordMatcher(resolved.keywords)

  const results = await Promise.allSettled(feeds.map(fetchFeed))
  const lists: NewsItem[][] = []
  const sources: Array<{ name: string; ok: boolean }> = []
  results.forEach((result, index) => {
    const feed = feeds[index]
    const ok = result.status === 'fulfilled'
    if (feed.dedicated || ok) sources.push({ name: feed.name, ok })
    if (!ok) {
      console.warn(`[news] ${feed.url} 실패`, result.reason)
      return
    }
    lists.push(feed.dedicated ? result.value : result.value.filter(matches))
  })

  const items = mergeItems(lists)
  // 다 실패하면 캐시하지 않아요(잠깐 뒤 다시 시도할 수 있게).
  const anyOk = results.some((result) => result.status === 'fulfilled')
  return json(
    { scope, items, sources, fetchedAt: new Date().toISOString() },
    anyOk ? 200 : 502,
    anyOk ? 900 : 0,
  )
}
