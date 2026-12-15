import type { CSSProperties } from 'react'
import FarmChicken from './FarmChicken'
import FarmIcon from './FarmIcons'
import './SaveCelebration.css'

const CONFETTI_COLORS = ['#ffd23f', '#5fd6a4', '#f28c28', '#8ecae6', '#f7a1c4', '#3a7d22']

// 매번 같은 모양이 나오도록 미리 정한 위치·지연
const PIECES = Array.from({ length: 18 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: (index % 6) * 0.09,
  drift: ((index % 5) - 2) * 14,
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  size: 6 + (index % 3) * 2,
}))

interface SaveCelebrationProps {
  /** EPL 기록이면 "모이 1알" 문구 */
  feedsFarm: boolean
}

/** 기록 저장 직후 잠깐 보이는 꽃가루 + 모이 먹는 병아리. 화면 조작은 막지 않아요. */
function SaveCelebration({ feedsFarm }: SaveCelebrationProps) {
  return (
    <div aria-hidden="true" className="save-celebration">
      <div className="save-confetti">
        {PIECES.map((piece, index) => (
          <span
            key={index}
            style={
              {
                left: `${piece.left}%`,
                width: piece.size,
                height: piece.size,
                background: piece.color,
                animationDelay: `${piece.delay}s`,
                '--drift': `${piece.drift}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="save-chick">
        <span className="save-chick-body">
          <FarmChicken size={84} stage="병아리" />
        </span>
        <span className="save-chick-corn">
          <FarmIcon name="corn" size={30} />
        </span>
        <span className="save-chick-crumbs">
          <span />
          <span />
          <span />
        </span>
        {feedsFarm && <span className="save-chick-bubble">모이 1알 냠냠!</span>}
      </div>
    </div>
  )
}

export default SaveCelebration
