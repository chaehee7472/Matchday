import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { findLeagueOfTeam, type NewsScope } from '../constants/news'
import { ROUTES } from '../constants/routes'
import {
  fetchNews,
  formatNewsTime,
  getCachedNews,
  getCachedTranslation,
  loadNewsPrefs,
  type NewsItem,
} from '../utils/news'
import './NewsHeadlinesCard.css'

/** 홈에서 응원팀(없으면 프리미어리그) 최신 기사 3개를 보여 줘요. */
function NewsHeadlinesCard({ team }: { team?: string }) {
  const league = team ? findLeagueOfTeam(team) : undefined
  const scope: NewsScope =
    team && league ? { kind: 'team', league: league.id, team } : { kind: 'league', league: 'pl' }
  const scopeKey = scope.kind === 'team' ? scope.team : scope.league
  const [items, setItems] = useState<NewsItem[] | null>(() => getCachedNews(scope)?.items ?? null)
  const [failed, setFailed] = useState(false)
  const translated = loadNewsPrefs().translated === true

  useEffect(() => {
    let active = true
    const target: NewsScope =
      team && league ? { kind: 'team', league: league.id, team } : { kind: 'league', league: 'pl' }
    fetchNews(target)
      .then((data) => {
        if (active) {
          setItems(data.items)
          setFailed(false)
        }
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
    // scopeKey 가 바뀔 때만 다시 불러요.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey])

  const title = scope.kind === 'team' ? `${scope.team} 현지 뉴스` : '프리미어리그 현지 뉴스'
  const top = (items ?? []).slice(0, 3)

  return (
    <section aria-labelledby="home-news-title" className="home-news">
      <div className="home-news-head">
        <h2 id="home-news-title">📰 {title}</h2>
        <Link to={ROUTES.news}>더 보기 →</Link>
      </div>
      {top.length > 0 ? (
        <ul className="home-news-list">
          {top.map((item) => (
            <li key={item.link}>
              <Link state={item} to={`${ROUTES.newsReader}?u=${encodeURIComponent(item.link)}`}>
                <span className="home-news-title">
                  {(translated && getCachedTranslation(item.title)) || item.title}
                </span>
                <span className="home-news-meta">
                  {item.source}
                  {item.publishedAt ? ` · ${formatNewsTime(item.publishedAt)}` : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="home-news-empty">
          {failed
            ? '기사를 불러오지 못했어요. 뉴스 탭에서 다시 시도해 보세요.'
            : items
              ? '지금은 새 기사가 없어요.'
              : '현지 기사를 모으는 중이에요…'}
        </p>
      )}
    </section>
  )
}

export default NewsHeadlinesCard
