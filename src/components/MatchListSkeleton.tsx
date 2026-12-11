import './MatchListSkeleton.css'

/** 경기 목록을 불러오는 동안 보여 주는 빈 카드 틀 (실제 카드와 같은 크기) */
function MatchListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div aria-live="polite" className="match-skeleton" role="status">
      <p className="match-skeleton-status">
        <span aria-hidden="true" className="match-skeleton-ball">
          ⚽
        </span>
        킥오프 준비 중이에요
      </p>
      {Array.from({ length: count }, (_, index) => (
        <div aria-hidden="true" className="match-skeleton-card" key={index}>
          <span className="match-skeleton-line" />
          <span className="match-skeleton-board">
            <span className="match-skeleton-team" />
            <span className="match-skeleton-score" />
            <span className="match-skeleton-team" />
          </span>
        </div>
      ))}
    </div>
  )
}

export default MatchListSkeleton
