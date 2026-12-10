import { Link } from 'react-router-dom'
import { EmptyState } from '../components/common'
import { ROUTES } from '../constants/routes'
import { useRecords } from '../hooks/useRecords'
import { toKoreanTeamName } from '../constants/teams'
import { toKstDayjs } from '../utils/date'

function MyPage() {
  const { records } = useRecords()
  const recentRecords = [...records].sort(
    (first, second) =>
      Date.parse(second.createdAt) - Date.parse(first.createdAt),
  )

  return (
    <section className="page my-page">
      <section aria-labelledby="my-records-heading" className="my-records">
        <h2 className="my-records-heading" id="my-records-heading">
          내 기록
        </h2>
        {recentRecords.length > 0 ? (
          <ul className="my-records-list">
            {recentRecords.map((record) => (
              <li key={record.id}>
                <Link
                  className="my-record-row"
                  to={ROUTES.recordDetail.replace(':id', record.id)}
                >
                  <span className="my-record-date">
                    {toKstDayjs(
                      `${record.matchDate}T00:00:00+09:00`,
                    ).format('MM/DD')}
                    {' ·'}
                  </span>
                  <span
                    className="my-record-matchup"
                    title={`${toKoreanTeamName(record.homeTeam)} vs ${toKoreanTeamName(record.awayTeam)}`}
                  >
                    {toKoreanTeamName(record.homeTeam)} vs{' '}
                    {toKoreanTeamName(record.awayTeam)}
                  </span>
                  <span className="my-record-title" title={record.title}>
                    · {record.title}
                  </span>
                  <span
                    aria-label={`별점 ${record.rating}점`}
                    className="my-record-rating"
                  >
                    · ★{record.rating}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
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
          🥚
        </span>
        <p className="profile-name">닉네임 (준비 중)</p>
      </div>
      <nav className="my-page-menu" aria-label="마이페이지 메뉴">
        <Link className="my-page-menu-item" to={ROUTES.teamSettings}>
          <span>응원팀 설정</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
        <Link className="my-page-menu-item" to={ROUTES.settings}>
          <span>설정·백업</span>
          <span aria-hidden="true">&gt;</span>
        </Link>
      </nav>
    </section>
  )
}

export default MyPage
