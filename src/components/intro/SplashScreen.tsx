import { useEffect, useRef, useState } from 'react'
import FarmChicken from '../FarmChicken'
import { prefersReducedMotion } from '../../utils/intro'
import './SplashScreen.css'

interface SplashScreenProps {
  variant: 'kickoff' | 'goal'
  onDone: () => void
}

/** 장면이 끝나고 저절로 넘어가기까지 걸리는 시간(ms) */
const SCENE_MS = { kickoff: 4300, goal: 3300 } as const
const FADE_MS = 900

const STARS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 53) % 100,
  top: (i * 37) % 42,
  delay: (i % 5) * 0.35,
}))

const CROWD = Array.from({ length: 30 }, (_, i) => ({
  height: 10 + ((i * 7) % 10),
  color: ['#2a3570', '#33407f', '#253063'][i % 3],
  delay: (i % 4) * 0.08,
}))

function nowClock() {
  const time = new Date().toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Seoul',
  })
  return time.replace(/^24/, '00')
}

function SplashScreen({ variant, onDone }: SplashScreenProps) {
  const [leaving, setLeaving] = useState(false)
  const [clock] = useState(nowClock)
  const doneRef = useRef(false)
  const reduced = prefersReducedMotion()

  function finish() {
    if (doneRef.current) return
    doneRef.current = true
    setLeaving(true)
    window.setTimeout(onDone, FADE_MS)
  }

  useEffect(() => {
    // 시작 화면이 떴으니 index.html의 임시 덮개는 걷어요.
    delete document.documentElement.dataset.splash
    const timer = window.setTimeout(finish, reduced ? 1200 : SCENE_MS[variant])
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') finish()
    }
    window.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
    // 처음 한 번만 시작해요.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      aria-label="매치데이 시작 화면. 누르면 바로 시작해요."
      className={`splash splash--${variant}${leaving ? ' is-leaving' : ''}${reduced ? ' is-reduced' : ''}`}
      onClick={finish}
      role="button"
      tabIndex={0}
    >
      <div aria-hidden="true" className="splash-sky">
        {STARS.map((star, index) => (
          <i
            className="splash-star"
            key={index}
            style={{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `${star.delay}s` }}
          />
        ))}
      </div>

      {variant === 'kickoff' && (
        <div aria-hidden="true" className="splash-board">
          <span className="splash-board-name">MATCHDAY</span>
          <span className="splash-board-tag">KICK OFF</span>
          <span className="splash-board-clock">{clock}</span>
        </div>
      )}

      <div className="splash-title">
        <p className="splash-logo">매치데이</p>
        <p className="splash-sub">
          {variant === 'kickoff' ? '오늘 경기, 기록할 준비 됐나요?' : '새벽 경기도 티켓 한 장으로'}
        </p>
      </div>

      <div aria-hidden="true" className="splash-crowd">
        {CROWD.map((fan, index) => (
          <span
            key={index}
            style={{ height: fan.height, background: fan.color, animationDelay: `${fan.delay}s` }}
          />
        ))}
      </div>

      <div aria-hidden="true" className="splash-pitch">
        {variant === 'kickoff' ? (
          <>
            <div className="splash-halfway" />
            <div className="splash-circle" />
            <div className="splash-spot" />
          </>
        ) : (
          <>
            <div className="splash-goal">
              <div className="splash-net" />
            </div>
            <div className="splash-box" />
            <div className="splash-arc" />
          </>
        )}
        <div className="splash-player">
          <div className="splash-chick">
            <FarmChicken size={72} stage="병아리" />
          </div>
          <div className="splash-ball">⚽</div>
        </div>
        {variant === 'goal' && <div className="splash-goal-pop">GOAL!</div>}
        {variant === 'goal' && (
          <div className="splash-confetti">
            {Array.from({ length: 14 }, (_, index) => (
              <i key={index} style={{ left: `${8 + index * 6.4}%`, animationDelay: `${1.25 + (index % 5) * 0.06}s` }} />
            ))}
          </div>
        )}
      </div>

      <p className="splash-tap">화면을 누르면 바로 시작</p>
    </div>
  )
}

export default SplashScreen
