import { useEffect, useMemo, useState } from 'react'
import NextMatchCard from '../components/NextMatchCard'
import NewsHeadlinesCard from '../components/NewsHeadlinesCard'
import { getBackupReminder, snoozeBackupReminder } from '../utils/safekeeping'
import { Link } from 'react-router-dom'
import FarmChicken from '../components/FarmChicken'
import FarmIcon from '../components/FarmIcons'
import TicketCard from '../components/TicketCard'
import { useAwards } from '../utils/awards'
import { PlayerFace } from '../components/PlayerPicker'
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
import { isFavoriteTeam, useSettings } from '../utils/settings'
import { getStorageUsage } from '../utils/backup'
import './HomePage.css'

const EPL_ROUNDS = Array.from({ length: 38 }, (_, index) => index + 1)

function HomePage() {
  const { records } = useRecords()
  const { settings } = useSettings()
  const { awards } = useAwards()
  const latestWeekly = Object.entries(awards.weekly).sort(
    ([first], [second]) => Number(second) - Number(first),
  )[0]
  const [monthKey] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const monthlyPick = awards.monthly[monthKey]
  const [storageWarning, setStorageWarning] = useState(false)
  const backupReminder = getBackupReminder(records)
  const [backupHidden, setBackupHidden] = useState(false)
  useEffect(() => {
    let active = true
    void getStorageUsage().then((usage) => {
      if (active) setStorageWarning(usage.warning)
    })
    return () => {
      active = false
    }
  }, [records.length])
  const favoriteTeam = settings.favoriteTeam
  const favoriteCount = records.filter(
    (record) =>
      isFavoriteTeam(record.homeTeam, favoriteTeam) ||
      isFavoriteTeam(record.awayTeam, favoriteTeam),
  ).length
  const progress = useMemo(() => calculateEplProgress(records), [records])
  const recordedRounds = new Set(progress.recordedRounds)
  const stageInfo = getFarmStageInfo(progress.rounds)
  const nextStage = getNextFarmStage(progress.rounds)
  const currentIndex = FARM_STAGES.findIndex(
    (info) => info.stage === stageInfo.stage,
  )
  const recentRecords = sortRecordsLatestFirst(records).slice(0, 2)
  const seasonLabel = CURRENT_SEASON.replace(/^20(\d\d)-20(\d\d)$/, '$1/$2')
  const homeCount = records.filter((record) => record.watchType === 'home')
    .length

  return (
    <section className="page home-page">
      {backupReminder.due && !backupHidden && (
        <div className="home-backup" role="status">
          <Link className="home-backup-link" to={ROUTES.settings}>
            💾 {backupReminder.daysSince === null
              ? `기록 ${backupReminder.newRecords}개가 아직 백업 전이에요.`
              : `마지막 백업 뒤 새 기록이 ${backupReminder.newRecords}개 쌓였어요.`}{' '}
            백업해 두세요 →
          </Link>
          <button
            className="home-backup-later"
            onClick={() => {
              snoozeBackupReminder()
              setBackupHidden(true)
            }}
            type="button"
          >
            나중에
          </button>
        </div>
      )}
      {storageWarning && (
        <Link className="home-storage-warning" role="alert" to={ROUTES.settings}>
          ⚠️ 저장 공간이 거의 찼어요. 백업하고 정리해 주세요 →
        </Link>
      )}
      {/* 농장 카드 */}
      <section className="farm-card" aria-labelledby="farm-card-title">
        <header className="farm-card-head">
          <span className="farm-card-label">
            <FarmIcon name="barn" size={22} />
            나의 집관 농장
          </span>
          <span className="farm-card-season">{seasonLabel} 시즌</span>
        </header>

        <div className="farm-pen" aria-hidden="true">
          <span className="farm-pen-tuft farm-pen-tuft--1" />
          <span className="farm-pen-tuft farm-pen-tuft--2" />
          <span className="farm-pen-tuft farm-pen-tuft--3" />
          <span className="farm-pen-flower farm-pen-flower--1" />
          <span className="farm-pen-flower farm-pen-flower--2" />
          <div className="farm-pen-chicken">
            <FarmChicken stage={stageInfo.stage} size={104} />
          </div>
          <span className="farm-pen-nest" />
        </div>

        <h1 className="farm-card-stage" id="farm-card-title">
          {stageInfo.stage}
        </h1>
        <p className="farm-card-message">{stageInfo.message}</p>
        <p className="farm-card-next">
          <FarmIcon name="sprout" size={18} />
          {nextStage
            ? `${nextStage.info.stage}까지 ${nextStage.remaining}라운드`
            : '최종 단계 달성!'}
        </p>

        <ol className="farm-steps" aria-label="성장 단계">
          {FARM_STAGES.map((info, index) => (
            <li
              aria-current={index === currentIndex ? 'step' : undefined}
              className={[
                'farm-step',
                index <= currentIndex ? 'farm-step--done' : '',
                index === currentIndex ? 'farm-step--current' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              key={info.stage}
            >
              <span className="farm-step-dot">{info.emoji}</span>
              <span className="farm-step-name">{info.stage}</span>
              <span className="farm-step-round">{info.minRounds}R</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 모이통 = EPL 진행도 */}
      <section className="feed-card" aria-labelledby="feed-card-title">
        <header className="feed-card-head">
          <h2 id="feed-card-title">
            <FarmIcon name="corn" size={22} />
            모이통 · 프리미어리그 집관 진행도
          </h2>
        </header>
        <div className="feed-card-numbers">
          <p>
            <strong>{progress.rounds}</strong>
            <span> / 38 라운드</span>
          </p>
          <strong className="feed-card-percent">{progress.percentage}%</strong>
        </div>
        <div
          aria-label={`38라운드 중 ${progress.rounds}라운드 기록, ${progress.percentage}%`}
          aria-valuemax={38}
          aria-valuemin={0}
          aria-valuenow={progress.rounds}
          className="feed-grains"
          role="progressbar"
        >
          {EPL_ROUNDS.map((round) => (
            <span
              className={
                recordedRounds.has(round)
                  ? 'feed-grain feed-grain--full'
                  : 'feed-grain'
              }
              key={round}
              title={`R${round}${recordedRounds.has(round) ? ' 기록함' : ''}`}
            />
          ))}
        </div>
        <p className="feed-card-hint">
          EPL 경기를 기록할 때마다 라운드 칸에 옥수수 알이 채워져요.
        </p>
      </section>

      {favoriteTeam ? (
        <Link className="home-team" to={ROUTES.teamSettings}>
          <span className="home-team-star" aria-hidden="true">⭐</span>
          <span>
            <b>{favoriteTeam}</b> 경기 {favoriteCount}개 기록
          </span>
          <span className="home-team-edit">변경</span>
        </Link>
      ) : (
        <Link className="home-team home-team--empty" to={ROUTES.teamSettings}>
          <span className="home-team-star" aria-hidden="true">💚</span>
          <span>응원팀을 정하면 티켓에 ⭐가 붙어요</span>
          <span className="home-team-edit">설정하기 →</span>
        </Link>
      )}

      {favoriteTeam && <NextMatchCard team={favoriteTeam} />}

      <NewsHeadlinesCard team={favoriteTeam} />

      <ul className="home-stats" aria-label="기록 요약">
        <li>
          <span aria-hidden="true">🎟️</span>
          <strong>{records.length}</strong>
          <small>전체 티켓</small>
        </li>
        <li>
          <span aria-hidden="true">📺</span>
          <strong>{homeCount}</strong>
          <small>집관</small>
        </li>
        <li>
          <span aria-hidden="true">🍻</span>
          <strong>{records.length - homeCount}</strong>
          <small>단관</small>
        </li>
      </ul>
      <Link className="home-stats-more" to={ROUTES.stats}>
        📊 달마다 본 경기·시즌 진행도 보기 →
      </Link>

      <section className="home-awards" aria-label="내가 뽑은 선수">
        <Link className="home-award" to={ROUTES.awards}>
          {latestWeekly?.[1].player && awards.photos[latestWeekly[1].player] ? (
            <PlayerFace name={latestWeekly[1].player} photo={awards.photos[latestWeekly[1].player]} size={40} />
          ) : (
            <span className="home-award-icon home-award-icon--week" aria-hidden="true">
              🏅
            </span>
          )}
          <span className="home-award-text">
            <small>
              이주의 선수{latestWeekly ? ` · R${latestWeekly[0]}` : ''}
            </small>
            {latestWeekly?.[1].player ? (
              <b>{latestWeekly[1].player}</b>
            ) : (
              <em>+ 뽑기</em>
            )}
          </span>
        </Link>
        <Link className="home-award" to={ROUTES.awards}>
          {monthlyPick && awards.photos[monthlyPick] ? (
            <PlayerFace name={monthlyPick} photo={awards.photos[monthlyPick]} size={40} />
          ) : (
            <span className="home-award-icon home-award-icon--month" aria-hidden="true">
              🏆
            </span>
          )}
          <span className="home-award-text">
            <small>{Number(monthKey.slice(5))}월 이달의 선수</small>
            {monthlyPick ? <b>{monthlyPick}</b> : <em>+ 뽑기</em>}
          </span>
        </Link>
      </section>

      <Link className="home-cta" to={ROUTES.matches}>
        <span aria-hidden="true">🐣</span> 모이 주기 · 경기 기록하기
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
