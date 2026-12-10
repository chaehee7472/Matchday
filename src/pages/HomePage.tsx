import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import FarmChicken from '../components/FarmChicken'
import TicketCard from '../components/TicketCard'
import {
  FARM_STAGES,
  getFarmStageInfo,
  getNextFarmStage,
} from '../constants/farm'
import { CURRENT_SEASON } from '../constants/leagues'
import { ROUTES } from '../constants/routes'
import { useRecords } from '../hooks/useRecords'
import { sortRecordsLatestFirst } from '../utils/recordList'
import { calculateEplProgress } from '../utils/records'
import './HomePage.css'

const EPL_ROUNDS = Array.from({ length: 38 }, (_, index) => index + 1)

function HomePage() {
  const { records } = useRecords()
  const progress = useMemo(() => calculateEplProgress(records), [records])
  const recordedRounds = new Set(progress.recordedRounds)
  const stageInfo = getFarmStageInfo(progress.rounds)
  const nextStage = getNextFarmStage(progress.rounds)
  const recentRecords = sortRecordsLatestFirst(records).slice(0, 2)
  const seasonLabel = CURRENT_SEASON.replace(/^20(\d\d)-20(\d\d)$/, '$1/$2')

  return (
    <section className="page home-page">
      <section className="home-farm" aria-labelledby="home-farm-title">
        <div className="home-farm-scene" aria-hidden="true">
          <span className="home-farm-sun" />
          <span className="home-farm-cloud home-farm-cloud--one" />
          <span className="home-farm-cloud home-farm-cloud--two" />
          <span className="home-farm-fence" />
          <span className="home-farm-ground" />
        </div>
        <div className="home-farm-chicken">
          <FarmChicken stage={stageInfo.stage} size={112} />
        </div>
        <div className="home-farm-text">
          <p className="home-farm-label">나의 집관 농장</p>
          <h1 className="home-farm-title" id="home-farm-title">
            {stageInfo.emoji} {stageInfo.stage}
          </h1>
          <p className="home-farm-message">{stageInfo.message}</p>
          <p className="home-farm-next">
            {nextStage
              ? `${nextStage.info.stage}까지 ${nextStage.remaining}라운드 남았어요`
              : '최종 단계 달성! 🏆'}
          </p>
        </div>
        <ol className="home-farm-steps" aria-label="성장 단계">
          {FARM_STAGES.map((info) => (
            <li
              aria-current={info.stage === stageInfo.stage ? 'step' : undefined}
              className={
                progress.rounds >= info.minRounds
                  ? 'home-farm-step home-farm-step--done'
                  : 'home-farm-step'
              }
              key={info.stage}
            >
              <span aria-hidden="true">{info.emoji}</span>
              {info.stage}
              <small>{info.minRounds}R</small>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-progress" aria-labelledby="home-progress-title">
        <div className="home-progress-head">
          <h2 id="home-progress-title">
            {seasonLabel} 프리미어리그 집관 진행도
          </h2>
          <strong className="home-progress-percent">
            {progress.percentage}%
          </strong>
        </div>
        <p className="home-progress-rounds">
          <strong>{progress.rounds}</strong> / 38 라운드
        </p>
        <div
          aria-label={`38라운드 중 ${progress.rounds}라운드 기록, ${progress.percentage}%`}
          aria-valuemax={38}
          aria-valuemin={0}
          aria-valuenow={progress.rounds}
          className="home-progress-bar"
          role="progressbar"
        >
          {EPL_ROUNDS.map((round) => (
            <span
              className={
                recordedRounds.has(round)
                  ? 'home-progress-cell home-progress-cell--done'
                  : 'home-progress-cell'
              }
              key={round}
              title={`R${round}${recordedRounds.has(round) ? ' 기록함' : ''}`}
            />
          ))}
        </div>
        <div className="home-progress-scale" aria-hidden="true">
          <span>R1</span>
          <span>R19</span>
          <span>R38</span>
        </div>
        <p className="home-progress-split">
          EPL 기록 {progress.matchCount}경기 · 📺 집관 {progress.homeCount} · 🍻
          단관 {progress.venueCount}
        </p>
      </section>

      <Link className="home-cta" to={ROUTES.matches}>
        ⚽ 경기 기록하기
      </Link>

      <section className="home-recent" aria-labelledby="home-recent-title">
        <div className="home-section-head">
          <h2 id="home-recent-title">최근 티켓</h2>
          {records.length > 0 && (
            <Link to={`${ROUTES.records}?view=list`}>모두 보기 →</Link>
          )}
        </div>
        {recentRecords.length > 0 ? (
          <ul className="ticket-list">
            {recentRecords.map((record) => (
              <li key={record.id}>
                <TicketCard record={record} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="home-recent-empty">
            아직 기록이 없어요. 첫 경기를 기록하면 여기에 티켓이 생겨요.
          </p>
        )}
      </section>
    </section>
  )
}

export default HomePage
