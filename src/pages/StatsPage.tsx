import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import dayjs from 'dayjs'
import { EmptyState } from '../components/common'
import { getCompetitionColor } from '../constants/competitionColors'
import { CURRENT_SEASON } from '../constants/leagues'
import { ROUTES } from '../constants/routes'
import { toKoreanTeamName } from '../constants/teams'
import { useRecords } from '../hooks/useRecords'
import { toKstDayjs } from '../utils/date'
import { getCompetitionName } from '../utils/recordList'
import {
  calculateMonthStats,
  calculateSeasonProgressList,
  countByMonth,
  formatSeasonLabel,
  getMonthKey,
  getSeasonMonths,
} from '../utils/stats'
import './StatsPage.css'

const EPL_ROUNDS = Array.from({ length: 38 }, (_, index) => index + 1)

function formatMonth(month: string): string {
  const [year, value] = month.split('-')
  return `${year}년 ${Number(value)}월`
}

function StatsPage() {
  const { records } = useRecords()
  const [thisMonth] = useState(() =>
    toKstDayjs(new Date().toISOString()).format('YYYY-MM'),
  )
  const latestMonth = useMemo(
    () => records.map(getMonthKey).sort().at(-1) ?? thisMonth,
    [records, thisMonth],
  )
  const [pickedMonth, setPickedMonth] = useState<string | null>(null)
  const month = pickedMonth ?? latestMonth
  const stats = useMemo(() => calculateMonthStats(records, month), [records, month])
  const seasonMonths = getSeasonMonths(CURRENT_SEASON)
  const monthlyCounts = countByMonth(records, seasonMonths)
  const maxCount = Math.max(1, ...monthlyCounts.map((item) => item.count))
  const seasons = calculateSeasonProgressList(records, CURRENT_SEASON)

  function moveMonth(step: number) {
    setPickedMonth(dayjs(`${month}-01`).add(step, 'month').format('YYYY-MM'))
  }

  if (records.length === 0) {
    return (
      <section className="page stats-page">
        <EmptyState
          action={{ label: '첫 기록 남기기', to: ROUTES.matches }}
          description="경기를 기록하면 달마다 몇 경기 봤는지 모아 보여 드려요."
          title="아직 통계가 없어요"
        />
      </section>
    )
  }

  return (
    <section className="page stats-page">
      <section className="stats-card" aria-labelledby="stats-month-heading">
        <div className="stats-month-nav">
          <button aria-label="이전 달" onClick={() => moveMonth(-1)} type="button">
            ◀
          </button>
          <h2 id="stats-month-heading">{formatMonth(month)}</h2>
          <button aria-label="다음 달" onClick={() => moveMonth(1)} type="button">
            ▶
          </button>
        </div>

        {stats.total === 0 ? (
          <p className="stats-empty">이 달에는 기록이 없어요.</p>
        ) : (
          <>
            <ul className="stats-tiles">
              <li>
                <small>본 경기</small>
                <span>{stats.total}</span>
              </li>
              <li>
                <small>📺 집관 · 🍻 단관</small>
                <span>
                  {stats.homeCount} · {stats.venueCount}
                </span>
              </li>
              <li>
                <small>🌙 새벽 경기</small>
                <span>{stats.dawnCount}</span>
              </li>
              <li>
                <small>평균 별점</small>
                <span>★ {stats.averageRating.toFixed(1)}</span>
              </li>
            </ul>

            <h3 className="stats-subheading">대회별</h3>
            <ul className="stats-league-bars">
              {stats.byCompetition.map(({ competition, count }) => (
                <li key={competition}>
                  <span className="stats-league-name">
                    {getCompetitionName(competition)}
                  </span>
                  <span className="stats-league-track">
                    <span
                      style={{
                        width: `${(count / stats.total) * 100}%`,
                        background: getCompetitionColor(competition).background,
                      }}
                      title={`${getCompetitionName(competition)} ${count}경기`}
                    />
                  </span>
                  <span className="stats-league-count">{count}</span>
                </li>
              ))}
            </ul>

            <ul className="stats-facts">
              {stats.topTeam && (
                <li>
                  👀 가장 많이 본 팀은 <em>{stats.topTeam.name}</em> (
                  {stats.topTeam.count}경기)
                </li>
              )}
              {stats.bestRecord && (
                <li>
                  ⭐ 이 달의 베스트 경기{' '}
                  <Link
                    to={ROUTES.recordDetail.replace(':id', stats.bestRecord.id)}
                  >
                    {toKoreanTeamName(stats.bestRecord.homeTeam)} vs{' '}
                    {toKoreanTeamName(stats.bestRecord.awayTeam)}
                  </Link>
                </li>
              )}
            </ul>
          </>
        )}
      </section>

      <section className="stats-card" aria-labelledby="stats-flow-heading">
        <h2 id="stats-flow-heading">
          {formatSeasonLabel(CURRENT_SEASON)} 달마다 본 경기 수
        </h2>
        <ol className="stats-month-bars">
          {monthlyCounts.map(({ month: item, count }) => (
            <li key={item}>
              <button
                aria-label={`${formatMonth(item)} ${count}경기`}
                aria-pressed={item === month}
                onClick={() => setPickedMonth(item)}
                title={`${formatMonth(item)} ${count}경기`}
                type="button"
              >
                <span className="stats-month-value">{count > 0 ? count : ''}</span>
                <span
                  className="stats-month-bar"
                  style={{ '--bar': `${(count / maxCount) * 100}%` } as CSSProperties}
                />
                <span className="stats-month-label">{Number(item.slice(5))}월</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="stats-help">막대를 누르면 위에서 그 달 통계를 볼 수 있어요.</p>
      </section>

      <section className="stats-card" aria-labelledby="stats-season-heading">
        <h2 id="stats-season-heading">시즌별 프리미어리그 진행도</h2>
        <ul className="stats-seasons">
          {seasons.map((season) => (
            <li key={season.season}>
              <div className="stats-season-head">
                <span>{formatSeasonLabel(season.season)}</span>
                <span>
                  {season.rounds}/38R · {season.percentage}%
                </span>
              </div>
              <ol
                aria-label={`${formatSeasonLabel(season.season)} 기록한 라운드`}
                className="stats-round-grid"
              >
                {EPL_ROUNDS.map((round) => {
                  const done = season.recordedRounds.includes(round)
                  return (
                    <li
                      className={done ? 'is-done' : undefined}
                      key={round}
                      title={`R${round}${done ? ' 기록함' : ''}`}
                    >
                      {round}
                    </li>
                  )
                })}
              </ol>
              <p className="stats-help">
                📺 집관 {season.homeCount} · 🍻 단관 {season.venueCount} · 기록{' '}
                {season.matchCount}개
              </p>
            </li>
          ))}
        </ul>
      </section>
    </section>
  )
}

export default StatsPage
