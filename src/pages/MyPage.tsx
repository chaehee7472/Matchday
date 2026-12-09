import { Link } from 'react-router-dom'
import { ROUTES } from '../constants/routes'

function MyPage() {
  return (
    <section className="page my-page">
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
