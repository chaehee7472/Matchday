import PixelBadge from '../components/PixelBadge'
import { useRecords } from '../hooks/useRecords'
import { useAwards } from '../utils/awards'
import { calculateBadges } from '../utils/badges'
import { useSettings } from '../utils/settings'
import './BadgesPage.css'

function BadgesPage() {
  const { records } = useRecords()
  const { awards } = useAwards()
  const { settings } = useSettings()
  const badges = calculateBadges({ records, awards, favoriteTeam: settings.favoriteTeam })
  const earned = badges.filter((badge) => badge.earned).length

  return (
    <section className="page badges-page">
      <header className="badges-summary">
        <p className="badges-summary-count">
          모은 배지 <span>{earned}</span> / {badges.length}
        </p>
        <div className="badges-summary-bar" aria-hidden="true">
          <span style={{ width: `${(earned / badges.length) * 100}%` }} />
        </div>
        <p className="badges-summary-help">경기를 기록할수록 메달이 하나씩 반짝여요.</p>
      </header>

      <ul className="badges-grid">
        {[...badges]
          .sort((first, second) => Number(second.earned) - Number(first.earned))
          .map((badge) => (
            <li className={badge.earned ? 'badge-card is-earned' : 'badge-card'} key={badge.id}>
              <PixelBadge color={badge.color} earned={badge.earned} emoji={badge.emoji} size={60} />
              <p className="badge-card-name">{badge.name}</p>
              <p className="badge-card-desc">{badge.description}</p>
              {badge.earned ? (
                <p className="badge-card-state">획득!</p>
              ) : (
                <div className="badge-card-progress" aria-label={`${badge.current}/${badge.goal}`}>
                  <span className="badge-card-track">
                    <span style={{ width: `${(badge.current / badge.goal) * 100}%` }} />
                  </span>
                  <small>
                    {badge.current}/{badge.goal}
                  </small>
                </div>
              )}
            </li>
          ))}
      </ul>
    </section>
  )
}

export default BadgesPage
