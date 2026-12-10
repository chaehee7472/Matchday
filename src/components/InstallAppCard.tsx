import { useState } from 'react'
import { useInstallPrompt } from '../utils/pwa'

/** 마이페이지: 홈 화면에 앱으로 설치하기 */
function InstallAppCard() {
  const { state, install } = useInstallPrompt()
  const [message, setMessage] = useState('')

  if (state === 'installed') {
    return (
      <p className="install-card install-card--done">
        📲 앱으로 실행 중이에요. 인터넷이 없어도 열 수 있어요.
      </p>
    )
  }

  return (
    <section className="install-card" aria-labelledby="install-card-title">
      <p className="install-card-title" id="install-card-title">
        📲 홈 화면에 매치데이 설치하기
      </p>
      {state === 'prompt' && (
        <>
          <p className="install-card-text">
            앱처럼 아이콘으로 바로 열리고, 인터넷이 없어도 기록을 볼 수 있어요.
          </p>
          <button
            className="install-card-button"
            onClick={async () => {
              const accepted = await install()
              setMessage(accepted ? '설치했어요! 홈 화면을 확인해 보세요.' : '')
            }}
            type="button"
          >
            앱 설치
          </button>
        </>
      )}
      {state === 'ios' && (
        <p className="install-card-text">
          Safari 아래쪽 <span aria-label="공유">공유 버튼(□↑)</span>을 누르고
          “홈 화면에 추가”를 고르면 돼요.
        </p>
      )}
      {state === 'unsupported' && (
        <p className="install-card-text">
          Chrome·Edge·삼성 인터넷에서는 주소창의 설치 아이콘이나 메뉴의 “앱
          설치(홈 화면에 추가)”로 설치할 수 있어요.
        </p>
      )}
      {message && (
        <p className="install-card-text" role="status">
          {message}
        </p>
      )}
    </section>
  )
}

export default InstallAppCard
