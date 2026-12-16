import { useState } from 'react'
import { useRecords } from '../hooks/useRecords'
import { CURRENT_SEASON } from '../constants/leagues'
import { useAwards } from '../utils/awards'
import PixelTrophies from '../components/PixelTrophies'
import PlayerPicker, { PlayerFace } from '../components/PlayerPicker'
import { EPL_TEAM_IDS } from '../constants/players'
import { toKoreanTeamName } from '../constants/teams'
import { useSettings } from '../utils/settings'
import type { MatchRecord } from '../types'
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

/** 한글·영어 어느 쪽으로 적힌 팀이든 PL 팀 영어 이름으로 */
function toEplTeam(name: string | undefined): string | undefined {
  if (!name) return undefined
  const korean = toKoreanTeamName(name)
  return Object.keys(EPL_TEAM_IDS).find((team) => toKoreanTeamName(team) === korean)
}

function suggestTeams(favoriteTeam: string | undefined, records: MatchRecord[]) {
  const list: { team: string; label: string }[] = []
  const favorite = toEplTeam(favoriteTeam)
  if (favorite) list.push({ team: favorite, label: '⭐' })
  for (const record of records) {
    for (const name of [record.homeTeam, record.awayTeam]) {
      const team = toEplTeam(name)
      if (team && !list.some((item) => item.team === team)) list.push({ team, label: '내 경기' })
    }
  }
  return list
}

function AwardsPage() {
  const { settings } = useSettings()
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
  const [playerPhoto, setPlayerPhoto] = useState<string | undefined>()
  const [monthlyPhoto, setMonthlyPhoto] = useState<string | undefined>()
  const [saved, setSaved] = useState<string | null>(null)
  const eplRecords = records.filter((record) => record.competition === 'EPL')
  const weeklyTeams = suggestTeams(
    settings.favoriteTeam,
    eplRecords.filter((record) => record.round === round),
  )
  const monthlyTeams = suggestTeams(
    settings.favoriteTeam,
    eplRecords.filter((record) => record.matchDate.startsWith(month)),
  )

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
    setPlayerPhoto(undefined)
    setManager(awards.weekly[String(next)]?.manager ?? '')
    setSaved(null)
  }

  function changeMonth(next: string) {
    setMonth(next)
    setMonthlyPlayer(awards.monthly[next] ?? '')
    setMonthlyPhoto(undefined)
    setSaved(null)
  }

  const weeklyList = Object.entries(awards.weekly).sort(
    ([first], [second]) => Number(second) - Number(first),
  )

  return (
    <section className="page awards-page">
      <div className="notebook">
        <div className="notebook-tabs" role="tablist">
          <button
            aria-selected={tab === 'weekly'}
            className="notebook-tab notebook-tab--weekly"
            onClick={() => {
              setTab('weekly')
              setSaved(null)
            }}
            role="tab"
            type="button"
          >
            🏅 이주의 선수
          </button>
          <button
            aria-selected={tab === 'monthly'}
            className="notebook-tab notebook-tab--monthly"
            onClick={() => {
              setTab('monthly')
              setSaved(null)
            }}
            role="tab"
            type="button"
          >
            🏆 이달의 선수
          </button>
        </div>

        <div className="notebook-paper">
          {tab === 'weekly' ? (
            <>
              <h1 className="notebook-title">🏅 이주의 선수·감독</h1>
              <form
                className="notebook-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  setSaved(
                    setWeekly(round, { player, manager }, playerPhoto)
                      ? `R${round} 적어 뒀어요 ✍️`
                      : '저장하지 못했어요',
                  )
                }}
              >
                <div className="notebook-round">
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
                    onChange={(event) =>
                      changeRound(Number(event.currentTarget.value))
                    }
                    value={round}
                  >
                    {ROUNDS.map((item) => (
                      <option key={item} value={item}>
                        PL {item}라운드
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
                <label className="notebook-line">
                  <span>⚽ 선수</span>
                  <input
                    maxLength={PLAYER_LIMIT}
                    onChange={(event) => {
                      setPlayer(event.currentTarget.value)
                      setPlayerPhoto(undefined)
                    }}
                    placeholder="적거나 아래 얼굴을 눌러요"
                    value={player}
                  />
                </label>
                <PlayerPicker
                  key="weekly"
                  onPick={(name, photo) => {
                    setPlayer(name.slice(0, PLAYER_LIMIT))
                    setPlayerPhoto(photo)
                  }}
                  suggestedTeams={weeklyTeams}
                  value={player}
                />
                {roundBests.length > 0 && (
                  <div className="notebook-suggest">
                    <small>R{round} 내 기록의 베스트 →</small>
                    {[...new Set(roundBests)].map((name) => (
                      <button
                        key={name}
                        onClick={() => setPlayer(name)}
                        type="button"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
                <label className="notebook-line">
                  <span>📋 감독</span>
                  <input
                    maxLength={PLAYER_LIMIT}
                    onChange={(event) => setManager(event.currentTarget.value)}
                    placeholder="여기에 적어 주세요"
                    value={manager}
                  />
                </label>
                <button className="notebook-save" type="submit">
                  ✍️ R{round} 적기
                </button>
                {saved && (
                  <p className="notebook-saved" role="status">
                    {saved}
                  </p>
                )}
              </form>

              <h2 className="notebook-subtitle">지난 라운드 기록</h2>
              {weeklyList.length === 0 ? (
                <p className="notebook-empty">아직 빈 페이지예요.</p>
              ) : (
                <ul className="notebook-entries">
                  {weeklyList.map(([key, award]) => (
                    <li key={key}>
                      <button
                        onClick={() => changeRound(Number(key))}
                        type="button"
                      >
                        <b>R{key}</b>
                        <span className="notebook-pick">
                          {award.player && awards.photos[award.player] ? (
                            <PlayerFace name={award.player} photo={awards.photos[award.player]} size={24} />
                          ) : (
                            '⚽'
                          )}
                          <span>{award.player ?? '-'}</span>
                        </span>
                        <span>📋 {award.manager ?? '-'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <h1 className="notebook-title">🏆 내가 뽑은 이달의 선수</h1>
              <form
                className="notebook-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  setSaved(
                    setMonthly(month, monthlyPlayer, monthlyPhoto)
                      ? `${formatMonth(month)} 적어 뒀어요 ✍️`
                      : '저장하지 못했어요',
                  )
                }}
              >
                <label className="notebook-line">
                  <span>📅 달</span>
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
                <label className="notebook-line">
                  <span>🏆 선수</span>
                  <input
                    maxLength={PLAYER_LIMIT}
                    onChange={(event) => {
                      setMonthlyPlayer(event.currentTarget.value)
                      setMonthlyPhoto(undefined)
                    }}
                    placeholder="적거나 아래 얼굴을 눌러요"
                    value={monthlyPlayer}
                  />
                </label>
                <PlayerPicker
                  key="monthly"
                  onPick={(name, photo) => {
                    setMonthlyPlayer(name.slice(0, PLAYER_LIMIT))
                    setMonthlyPhoto(photo)
                  }}
                  suggestedTeams={monthlyTeams}
                  value={monthlyPlayer}
                />
                <button className="notebook-save" type="submit">
                  ✍️ 적기
                </button>
                {saved && (
                  <p className="notebook-saved" role="status">
                    {saved}
                  </p>
                )}
              </form>

              <h2 className="notebook-subtitle">
                {CURRENT_SEASON.replace('-', '/')} 시즌
              </h2>
              <ul className="notebook-months">
                {seasonMonths.map((item) => (
                  <li key={item}>
                    <button onClick={() => changeMonth(item)} type="button">
                      <b>{Number(item.slice(5, 7))}월</b>
                      <span className="notebook-dots" aria-hidden="true" />
                      <span
                        className={
                          awards.monthly[item]
                            ? 'notebook-month-name'
                            : 'notebook-month-name notebook-month-name--empty'
                        }
                      >
                        {awards.monthly[item] && awards.photos[awards.monthly[item]] && (
                          <PlayerFace
                            name={awards.monthly[item]}
                            photo={awards.photos[awards.monthly[item]]}
                            size={24}
                          />
                        )}
                        <span>{awards.monthly[item] ?? '아직'}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="notebook-trophies">
            <PixelTrophies
              caption={
                tab === 'weekly'
                  ? 'PL 이주의 선수 확인하기'
                  : 'PL 공식 이달의 선수 확인하기'
              }
            />
          </div>
        </div>
      </div>
    </section>
  )
}

export default AwardsPage
