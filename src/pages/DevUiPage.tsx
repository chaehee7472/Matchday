import { useState } from 'react'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common'
import NotFoundPage from './NotFoundPage'

function DevUiPage() {
  const [notice, setNotice] = useState('')

  return (
    <div className="dev-ui-page">
      <h1>공통 UI 상태 미리보기</h1>
      <div className="dev-ui-preview-item">
        <LoadingState />
      </div>
      <div className="dev-ui-preview-item">
        <ErrorState
          description={
            'VAR 판독처럼 잠깐 확인이 필요해요.\n다시 시도하거나 직접 입력할 수 있어요.'
          }
          onRetry={() => setNotice('다시 시도 버튼을 눌렀어요.')}
          secondaryAction={{
            label: '직접 입력하기',
            onClick: () => setNotice('직접 입력하기 버튼을 눌렀어요.'),
          }}
          title="경기를 불러오지 못했어요"
        />
      </div>
      <div className="dev-ui-preview-item">
        <EmptyState
          action={{ label: '첫 기록 남기기', to: '/records/new' }}
          description={'경기를 기록하면 노트에\n한 줄씩 쌓여요.'}
          title="감독 노트가 아직 비어 있어요"
          variant="manager"
        />
      </div>
      <div className="dev-ui-preview-item">
        <EmptyState
          action={{ label: '첫 기록 남기기', to: '/records/new' }}
          description={'첫 경기를 기록하면\n첫 페이지가 채워져요.'}
          title="집관 노트가 아직 비어 있어요"
          variant="note"
        />
      </div>
      <div className="dev-ui-preview-item dev-ui-not-found">
        <NotFoundPage />
      </div>
      {notice && (
        <p className="dev-ui-notice" role="status">
          {notice}
        </p>
      )}
    </div>
  )
}

export default DevUiPage
