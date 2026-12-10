export const THESPORTSDB_BASE_URL =
  'https://www.thesportsdb.com/api/v1/json/123'

export function getRoundEventsUrl(
  leagueId: number,
  round: number,
  season: string,
): string {
  const params = new URLSearchParams({
    id: String(leagueId),
    r: String(round),
    s: season,
  })

  return `${THESPORTSDB_BASE_URL}/eventsround.php?${params.toString()}`
}

export const MATCH_DATA_ATTRIBUTION = '경기 데이터: TheSportsDB'
