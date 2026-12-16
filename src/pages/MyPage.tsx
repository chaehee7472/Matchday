import { Link } from 'react-router-dom'
import { EmptyState } from '../components/common'
import { ROUTES } from '../constants/routes'
import { useRecords } from '../hooks/useRecords'
import TicketCard from '../components/TicketCard'
import InstallAppCard from '../components/InstallAppCard'
import { sortRecordsLatestFirst } from '../utils/recordList'
import { calculateEplProgress } from '../utils/records'
import { getFarmStageInfo } from '../constants/farm'
import { MATCH_DATA_ATTRIBUTION } from '../constants/api'
import { useAwards } from '../utils/awards'
import { calculateBadges } from '../utils/badges'
import { useSettings } from '../utils/settings'
import { APP_INFO } from '../constants/app'
import { ChickBallIcon } from '../components/icons/ChickBallIcon'
import { useAccount } from '../utils/account'
import { forceAppUpdate } from '../utils/appUpdate'
import { useState } from 'react'

function MyPage() {
  const { records } = useRecords()
  const recentRecords = sortRecordsLatestFirst(records)
  const stageInfo = getFarmStageInfo(calculateEplProgress(records).rounds)
  const { awards } = useAwards()
  const { settings } = useSettings()
  const badges = calculateBadges({ records, awards, favoriteTeam: settings.favoriteTeam })
  const earnedBadges = badges.filter((badge) => badge.earned).length
  const account = useAccount()
  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'latest'>('idle')

  return (
    <section className="page my-page">
      <div className="profile-card">
        <span className="profile-avatar" aria-hidden="true">
          {stageInfo.emoji}
        </span>
        <p className="profile-name">
          집관러 · {stageInfo.stage} 단계
        </p>
      </div>
      <section aria-labelledby="my-records-heading" className="my-records">
        <h2 className="my-records-heading" id="my-records-heading">
          내 기록
        </h2>
        {recentRecords.length > 0 ? (
          <>
            <ul className="ticket-list">
              {recentRecords.slice(0, 3).map((record) => (
                <li key={record.id}>
                  <TicketCard record={record} />
                </li>
              ))}
            </ul>
            <Link className="my-records-more" to={`${ROUTES.records}?view=list`}>
              티켓 {recentRecords.length}장 모두 보기 →
            </Link>
          </>
        ) : (
          <EmptyState
            action={{ label: '첫 기록 남기기', to: ROUTES.matches }}
            description="첫 경기를 기록해 보세요."
            title="아직 기록이 없어요"
          />
        )}
      </section>
      <section className="my-page-group" aria-labelledby="my-group-activity">
        <h2 className="my-page-group-title" id="my-group-activity">내 활동</h2>
        <nav className="my-page-menu">
          <Link className="my-page-menu-item" to={ROUTES.awards}>
            <span>🏅 내가 뽑은 이주의·이달의 선수</span>
            <span aria-hidden="true">&gt;</span>
          </Link>
          <Link className="my-page-menu-item" to={ROUTES.stats}>
            <span>📊 기록 통계 · 시즌 진행도</span>
            <span aria-hidden="true">&gt;</span>
          </Link>
          <Link className="my-page-menu-item" to={ROUTES.badges}>
            <span>🎖️ 배지 모음 · {earnedBadges}/{badges.length}</span>
            <span aria-hidden="true">&gt;</span>
          </Link>
          <Link className="my-page-menu-item" to={ROUTES.recap}>
            <span>📜 시즌 결산 카드</span>
            <span aria-hidden="true">&gt;</span>
          </Link>
          <Link className="my-page-menu-item" to={ROUTES.news}>
            <span>📰 현지 뉴스 · 기자 X 모음</span>
            <span aria-hidden="true">&gt;</span>
          </Link>
        </nav>
      </section>

      <section className="my-page-group" aria-labelledby="my-group-settings">
        <h2 className="my-page-group-title" id="my-group-settings">계정·설정</h2>
        <nav className="my-page-menu">
          <Link className="my-page-menu-item" to={ROUTES.account}>
            <span>
              ☁️ 계정·기기 연동
              <span className={account.user ? 'my-account-chip my-account-chip--on' : 'my-account-chip'}>
                {account.user ? '로그인됨' : account.ready ? '로그인 안 함' : '확인 중…'}
              </span>
            </span>
            <span aria-hidden="true">&gt;</span>
          </Link>
          <Link className="my-page-menu-item" to={ROUTES.teamSettings}>
            <span>
              ⭐ 응원팀
              {settings.favoriteTeam && (
                <span className="my-page-menu-value">{settings.favoriteTeam}</span>
              )}
            </span>
            <span aria-hidden="true">&gt;</span>
          </Link>
          <Link className="my-page-menu-item" to={ROUTES.settings}>
            <span>⚙️ 설정·백업</span>
            <span aria-hidden="true">&gt;</span>
          </Link>
        </nav>
        <InstallAppCard />
      </section>

      <section className="my-page-group" aria-labelledby="my-group-info">
        <h2 className="my-page-group-title" id="my-group-info">앱 정보</h2>
      <section className="my-app-info" aria-label="앱 정보">
        <ChickBallIcon className="my-app-info-icon" size={44} />
        <div className="my-app-info-text">
          <p className="my-app-info-name">
            {APP_INFO.name} <span>v{APP_INFO.version}</span>
          </p>
          <p className="my-app-info-meta">
            {APP_INFO.tagline}
            <br />
            만든 사람 {APP_INFO.madeBy} · {APP_INFO.course}
          </p>
        </div>
        <a
          className="my-app-info-link"
          href={APP_INFO.githubUrl}
          rel="noreferrer"
          target="_blank"
        >
          GitHub ↗
        </a>
      </section>
      <button
        className="my-app-update"
        disabled={updateState === 'checking'}
        onClick={() => {
          setUpdateState('checking')
          void forceAppUpdate().then((updated) => {
            if (!updated) setUpdateState('latest')
          })
        }}
        type="button"
      >
        {updateState === 'checking'
          ? '새 버전 확인 중…'
          : updateState === 'latest'
            ? '✓ 지금이 최신 버전이에요'
            : '🔄 새 버전 받기 (새로고침)'}
      </button>
      <p className="my-page-credits">
        {MATCH_DATA_ATTRIBUTION} · 단관·펍 정보: 언론 기사·가게 인스타그램 정리(2026년 12월)
        <br />
        {account.user
          ? '기록과 사진은 이 기기와 내 계정에 함께 저장돼요.'
          : '기록과 사진은 이 기기 브라우저에만 저장돼요.'}
      </p>
      </section>
    </section>
  )
}

export default MyPage
