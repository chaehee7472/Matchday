import { useState } from 'react'
import { useRecords } from '../hooks/useRecords'
import { CURRENT_SEASON } from '../constants/leagues'
import { useAwards } from '../utils/awards'
import './AwardsPage.css'

const ROUNDS = Array.from({ length: 38 }, (_, index) => index + 1)
const PLAYER_LIMIT = 20

/** 시즌 달: 8월 ~ 다음 해 5월 */
function getSeasonMonths(season: string): string[] {
  const startYear = Number(season.slice(0, 4))
  return Array.from({ length: 10 }, (_, index) => {
    const month = ((7 + index) % 12) + 1
    const year = month >= 8 ? startYear : startYear + 1
    return `${year}-${String(month).padStart(2, '0')}`
  })
}

function formatMonth(month: string): string {
  return `${Number(month.slice(0, 4))}년 ${Number(month.slice(5, 7))}월`
}

function AwardsPage() {
  const { records } = useRecords()
  const { awards, setWeekly, setMonthly } = useAwards()
  const [tab, setTab] = useState<'weekly' | 'monthly'>('weekly')
  const [round, setRound] = useState(() => {
    const recorded = records
      .filter((record) => record.competition === 'EPL' && record.round)
      .map((record) => record.round as number)
    return recorded.length > 0 ? Math.max(...recorded) : 1
  })
  const seasonMonths = getSeasonMonths(CURRENT_SEASON)
  const [month, setMonth] = useState(() => {
    const now = new Date()
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    return seasonMonths.includes(key) ? key : seasonMonths[0]
  })
  const weekly = awards.weekly[String(round)] ?? {}
  const [player, setPlayer] = useState(weekly.player ?? '')
  const [manager, setManager] = useState(weekly.manager ?? '')
  const [monthlyPlayer, setMonthlyPlayer] = useState(awards.monthly[month] ?? '')
  const [saved, setSaved] = useState<string | null>(null)

  const roundBests = records
    .filter(
      (record) =>
        record.competition === 'EPL' &&
        record.round === round &&
        record.template?.bestPlayer,
    )
    .map((record) => record.template?.bestPlayer as string)

  function changeRound(next: number) {
    setRound(next)
    setPlayer(awards.weekly[String(next)]?.player ?? '')
    setManager(awards.weekly[String(next)]?.manager ?? '')
    setSaved(null)
  }

  function changeMonth(next: string) {
    setMonth(next)
    setMonthlyPlayer(awards.monthly[next] ?? '')
    setSaved(null)
  }

  const weeklyList = Object.entries(awards.weekly).sort(
    ([first], [second]) => Number(second) - Number(first),
  )

  return (
    <section className="page awards-page">
      <div className="awards-tabs" role="tablist">
        <button
          aria-selected={tab === 'weekly'}
          onClick={() => setTab('weekly')}
          role="tab"
          type="button"
        >
          🏅 이주의 선수·감독
        </button>
        <button
          aria-selected={tab === 'monthly'}
          onClick={() => setTab('monthly')}
          role="tab"
          type="button"
        >
          🏆 이달의 선수
        </button>
      </div>

      {tab === 'weekly' ? (
        <>
          <form
            className="awards-card"
            onSubmit={(event) => {
              event.preventDefault()
              setSaved(
                setWeekly(round, { player, manager })
                  ? `R${round} 저장했어요`
                  : '저장하지 못했어요',
              )
            }}
          >
            <div className="awards-round">
              <button
                aria-label="이전 라운드"
                disabled={round <= 1}
                onClick={() => changeRound(round - 1)}
                type="button"
              >
                ◀
              </button>
              <select
                aria-label="라운드"
                onChange={(event) => changeRound(Number(event.currentTarget.value))}
                value={round}
              >
                {ROUNDS.map((item) => (
                  <option key={item} value={item}>
                    프리미어리그 R{item}
                  </option>
                ))}
              </select>
              <button
                aria-label="다음 라운드"
                disabled={round >= 38}
                onClick={() => changeRound(round + 1)}
                type="button"
              >
                ▶
              </button>
            </div>
            <label>
              <span>⚽ 이주의 선수</span>
              <input
                maxLength={PLAYER_LIMIT}
                onChange={(event) => setPlayer(event.currentTarget.value)}
                placeholder="예: 매디슨"
                value={player}
              />
            </label>
            {roundBests.length > 0 && (
              <div className="awards-suggest">
                <small>R{round} 기록의 베스트 선수</small>
                {[...new Set(roundBests)].map((name) => (
                  <button key={name} onClick={() => setPlayer(name)} type="button">
                    {name}
                  </button>
                ))}
              </div>
            )}
            <label>
              <span>📋 이주의 감독</span>
              <input
                maxLength={PLAYER_LIMIT}
                onChange={(event) => setManager(event.currentTarget.value)}
                placeholder="예: 프랑크"
                value={manager}
              />
            </label>
            <button className="awards-save" type="submit">
              R{round} 저장
            </button>
            {saved && (
              <p className="awards-saved" role="status">
                {saved}
              </p>
            )}
          </form>

          <h2 className="awards-h2">내가 뽑은 라운드별 수상</h2>
          {weeklyList.length === 0 ? (
            <p className="awards-empty">아직 뽑은 선수가 없어요.</p>
          ) : (
            <ul className="awards-list">
              {weeklyList.map(([key, award]) => (
                <li key={key}>
                  <button onClick={() => changeRound(Number(key))} type="button">
                    <b>R{key}</b>
                    <span>⚽ {award.player ?? '-'}</span>
                    <span>📋 {award.manager ?? '-'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <form
            className="awards-card"
            onSubmit={(event) => {
              event.preventDefault()
              setSaved(
                setMonthly(month, monthlyPlayer)
                  ? `${formatMonth(month)} 저장했어요`
                  : '저장하지 못했어요',
              )
            }}
          >
            <label>
              <span>달</span>
              <select
                onChange={(event) => changeMonth(event.currentTarget.value)}
                value={month}
              >
                {seasonMonths.map((item) => (
                  <option key={item} value={item}>
                    {formatMonth(item)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>🏆 내가 뽑은 이달의 선수</span>
              <input
                maxLength={PLAYER_LIMIT}
                onChange={(event) => setMonthlyPlayer(event.currentTarget.value)}
                placeholder="예: 쿨루세브스키"
                value={monthlyPlayer}
              />
            </label>
            <button className="awards-save" type="submit">
              저장
            </button>
            {saved && (
              <p className="awards-saved" role="status">
                {saved}
              </p>
            )}
          </form>

          <h2 className="awards-h2">시즌 이달의 선수</h2>
          <ul className="awards-months">
            {seasonMonths.map((item) => (
              <li
                className={awards.monthly[item] ? 'awards-month awards-month--filled' : 'awards-month'}
                key={item}
              >
                <small>{Number(item.slice(5, 7))}월</small>
                <b>{awards.monthly[item] ?? '—'}</b>
              </li>
            ))}
          </ul>
          <a
            className="awards-official"
            href="https://www.premierleague.com/news/83956"
            rel="noopener noreferrer"
            target="_blank"
          >
            프리미어리그 공식 이달의 선수 안내 보기 ↗
          </a>
        </>
      )}
    </section>
  )
}

export default AwardsPage
