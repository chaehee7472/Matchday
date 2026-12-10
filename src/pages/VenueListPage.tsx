import { useSearchParams } from 'react-router-dom'
import { VENUES, VENUE_REGIONS, VENUE_SPORTS } from '../data'
import { useRecords } from '../hooks/useRecords'
import type { Venue } from '../types'
import './VenueListPage.css'

function VenueCard({ venue, visits }: { venue: Venue; visits: number }) {
  return (
    <article className="venue-card">
      <header className="venue-card-head">
        <span className="venue-card-sign" aria-hidden="true">
          🍺
        </span>
        <div className="venue-card-heading">
          <h2>{venue.name}</h2>
          <p>
            📍 {venue.region} · {venue.area}
          </p>
        </div>
        {visits > 0 && (
          <span className="venue-card-visits">내 기록 {visits}</span>
        )}
      </header>
      {venue.description && (
        <p className="venue-card-description">{venue.description}</p>
      )}
      <ul className="venue-card-tags" aria-label="특징">
        {venue.sports.map((sport) => (
          <li className="venue-card-tag venue-card-tag--sport" key={sport}>
            {sport}
          </li>
        ))}
        {venue.tags.map((tag) => (
          <li className="venue-card-tag" key={tag}>
            {tag}
          </li>
        ))}
      </ul>
      {(venue.address || venue.sourceUrl) && (
        <p className="venue-card-meta">
          {venue.address && <span>{venue.address}</span>}
          {venue.sourceUrl && (
            <a href={venue.sourceUrl} rel="noopener noreferrer" target="_blank">
              출처: {venue.sourceName ?? '소개 글'}
              <span className="sr-only"> (새 탭)</span>
            </a>
          )}
        </p>
      )}
      {(venue.instagramUrl || venue.naverMapUrl) && (
        <div className="venue-card-links">
          {venue.instagramUrl && (
            <a
              className="venue-link venue-link--instagram"
              href={venue.instagramUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              인스타그램
              <span className="sr-only"> (새 탭)</span>
            </a>
          )}
          {venue.naverMapUrl && (
            <a
              className="venue-link venue-link--map"
              href={venue.naverMapUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              네이버 지도
              <span className="sr-only"> (새 탭)</span>
            </a>
          )}
        </div>
      )}
    </article>
  )
}

function VenueListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { records } = useRecords()
  const region = searchParams.get('region') ?? 'all'
  const sport = searchParams.get('sport') ?? 'all'

  const venues = VENUES.filter(
    (venue) =>
      (region === 'all' || venue.region === region) &&
      (sport === 'all' || venue.sports.some((item) => item === sport)),
  )

  function updateFilter(key: 'region' | 'sport', value: string) {
    const next = new URLSearchParams(searchParams)
    if (value === 'all') next.delete(key)
    else next.set(key, value)
    setSearchParams(next, { replace: true })
  }

  return (
    <section className="page venue-page">
      <div className="venue-intro">
        <p className="venue-intro-title">같이 보면 두 배로 신나요 🍻</p>
        <p className="venue-intro-text">
          해외축구를 함께 볼 수 있는 펍과 스포츠 바를 모았어요. 단관 행사
          소식은 가게 인스타그램에서 확인해 주세요.
        </p>
      </div>

      <div className="venue-filters">
        <div className="venue-chips" aria-label="지역 필터">
          {['all', ...VENUE_REGIONS].map((value) => (
            <button
              aria-pressed={region === value}
              className="venue-chip"
              key={value}
              onClick={() => updateFilter('region', value)}
              type="button"
            >
              {value === 'all' ? '전체 지역' : value}
            </button>
          ))}
        </div>
        <div className="venue-chips" aria-label="종목 필터">
          {['all', ...VENUE_SPORTS].map((value) => (
            <button
              aria-pressed={sport === value}
              className="venue-chip venue-chip--small"
              key={value}
              onClick={() => updateFilter('sport', value)}
              type="button"
            >
              {value === 'all' ? '전체 종목' : value}
            </button>
          ))}
        </div>
      </div>

      <p className="venue-count" aria-live="polite">
        {venues.length}곳
      </p>

      {venues.length > 0 ? (
        <ul className="venue-list">
          {venues.map((venue) => (
            <li key={venue.id}>
              <VenueCard
                venue={venue}
                visits={records.filter((record) => record.venueId === venue.id).length}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="venue-empty">
          <p>조건에 맞는 가게가 없어요.</p>
          <button
            onClick={() => setSearchParams({}, { replace: true })}
            type="button"
          >
            필터 초기화
          </button>
        </div>
      )}

      <p className="venue-notice">
        2026년 12월 기준으로 정리한 정보예요. 영업시간과 중계 여부는 방문 전에
        가게에 꼭 확인해 주세요.
      </p>
    </section>
  )
}

export default VenueListPage
