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

function MyPage() {
  const { records } = useRecords()
  const recentRecords = sortRecordsLatestFirst(records)
  const stageInfo = getFarmStageInfo(calculateEplProgress(records).rounds)
  const { awards } = useAwards()
  const { settings } = useSettings()
  const badges = calculateBadges({ records, awards, favoriteTeam: settings.favoriteTeam })
  const earnedBadges = badges.filter((badge) => badge.earned).length

  return (
    <section className="page my-page">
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
      <div className="profile-card">
        <span className="profile-avatar" aria-hidden="true">
          {stageInfo.emoji}
        </span>
        <p className="profile-name">
          집관러 · {stageInfo.stage} 단계
        </p>
      </div>
      <InstallAppCard />
      <nav className="my-page-menu" aria-label="마이페이지 메뉴">
        <Link className="my-page-menu-item" to={ROUTES.badges}>
          <span>🎖️ 배지 모음 · {earnedBadges}/{badges.length}</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
        <Link className="my-page-menu-item" to={ROUTES.recap}>
          <span>📜 시즌 결산 카드</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
        <Link className="my-page-menu-item" to={ROUTES.stats}>
          <span>📊 기록 통계 · 시즌 진행도</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
        <Link className="my-page-menu-item" to={ROUTES.awards}>
          <span>🏅 내가 뽑은 이주의·이달의 선수</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
        <Link className="my-page-menu-item" to={ROUTES.teamSettings}>
          <span>응원팀 설정</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
        <Link className="my-page-menu-item" to={ROUTES.settings}>
          <span>설정·백업</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
      </nav>
      <p className="my-page-credits">
        {MATCH_DATA_ATTRIBUTION} · 단관·펍 정보: 언론 기사 정리(2026년 12월)
        <br />
        기록과 사진은 이 기기 브라우저에만 저장돼요.
      </p>
    </section>
  )
}

export default MyPage
