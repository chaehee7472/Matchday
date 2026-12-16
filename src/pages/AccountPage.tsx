import { useEffect, useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/common'
import {
  initAccount,
  requestSync,
  resolveFirstLogin,
  sendPasswordReset,
  signIn,
  signOut,
  signUp,
  updatePassword,
  useAccount,
} from '../utils/account'
import './SettingsPage.css'
import './AccountPage.css'

type Mode = 'login' | 'signup' | 'reset'
type Message = { tone: 'ok' | 'error'; text: string } | null

const MIN_PASSWORD = 6

function formatAgo(iso: string | null): string {
  if (!iso) return '아직 없어요'
  const diff = Math.max(0, Date.now() - Date.parse(iso))
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return '방금 전'
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  return `${Math.floor(hours / 24)}일 전`
}

function AccountPage() {
  const account = useAccount()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const [wipeOpen, setWipeOpen] = useState(false)

  useEffect(() => {
    void initAccount()
  }, [])

  if (!account.configured) {
    return (
      <section className="page settings-page account-page">
        <section className="settings-card">
          <h2>☁️ 계정 연결 준비 중</h2>
          <p className="settings-help">
            아직 서버 주소가 연결되지 않았어요. 지금처럼 로그인 없이 이 기기에 기록하면 되고,
            연결되면 여기서 가입하고 다른 기기와 기록을 맞출 수 있어요.
          </p>
        </section>
      </section>
    )
  }

  if (!account.ready) {
    return (
      <section className="page settings-page account-page">
        <p className="account-status" role="status">계정 정보를 확인하고 있어요…</p>
      </section>
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    const trimmed = email.trim()
    if (!trimmed) {
      setMessage({ tone: 'error', text: '이메일을 적어 주세요.' })
      return
    }
    if (mode !== 'reset' && password.length < MIN_PASSWORD) {
      setMessage({ tone: 'error', text: `비밀번호는 ${MIN_PASSWORD}자 이상이에요.` })
      return
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        const result = await signIn(trimmed, password)
        if (!result.ok) setMessage({ tone: 'error', text: result.message ?? '로그인하지 못했어요.' })
        else setPassword('')
      } else if (mode === 'signup') {
        const result = await signUp(trimmed, password)
        if (!result.ok) setMessage({ tone: 'error', text: result.message ?? '가입하지 못했어요.' })
        else if (result.needsEmailCheck) {
          setMessage({
            tone: 'ok',
            text: `${trimmed} 메일함에서 인증 링크를 눌러 주세요. 링크를 누르면 이 화면으로 돌아와 로그인돼요.`,
          })
          setPassword('')
        } else setPassword('')
      } else {
        const result = await sendPasswordReset(trimmed)
        setMessage(
          result.ok
            ? { tone: 'ok', text: '비밀번호를 새로 정하는 링크를 메일로 보냈어요.' }
            : { tone: 'error', text: result.message ?? '메일을 보내지 못했어요.' },
        )
      }
    } finally {
      setBusy(false)
    }
  }

  async function submitNewPassword(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    if (password.length < MIN_PASSWORD) {
      setMessage({ tone: 'error', text: `비밀번호는 ${MIN_PASSWORD}자 이상이에요.` })
      return
    }
    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    setPassword('')
    setMessage(
      result.ok
        ? { tone: 'ok', text: '새 비밀번호로 바꿨어요.' }
        : { tone: 'error', text: result.message ?? '바꾸지 못했어요.' },
    )
  }

  async function logout(wipe: boolean) {
    setWipeOpen(false)
    setBusy(true)
    const result = await signOut({ wipe })
    setBusy(false)
    setMessage(
      result.ok
        ? {
            tone: 'ok',
            text: wipe
              ? '로그아웃하고 이 기기의 기록을 지웠어요. 계정에는 그대로 있어요.'
              : '로그아웃했어요. 이 기기 기록은 그대로 남아 있어요.',
          }
        : { tone: 'error', text: result.message ?? '로그아웃하지 못했어요.' },
    )
  }

  const messageView = message && (
    <p
      className={`settings-message${message.tone === 'error' ? ' settings-message--error' : ''}`}
      role={message.tone === 'error' ? 'alert' : 'status'}
    >
      {message.text}
    </p>
  )

  /* 비밀번호 재설정 링크로 들어온 경우 */
  if (account.recovery && account.user) {
    return (
      <section className="page settings-page account-page">
        <form className="settings-card account-form" onSubmit={submitNewPassword}>
          <h2>🔑 새 비밀번호 정하기</h2>
          <label className="account-field">
            <span>새 비밀번호 ({MIN_PASSWORD}자 이상)</span>
            <input
              autoComplete="new-password"
              minLength={MIN_PASSWORD}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </label>
          <button className="settings-button" disabled={busy} type="submit">
            {busy ? '바꾸는 중…' : '비밀번호 바꾸기'}
          </button>
          {messageView}
        </form>
      </section>
    )
  }

  /* 로그인한 경우 */
  if (account.user) {
    const { sync, choice } = account
    return (
      <section className="page settings-page account-page">
        {choice && (
          <section className="settings-card account-choice" aria-labelledby="account-choice-title">
            <h2 id="account-choice-title">📦 이 기기 기록을 어떻게 할까요?</h2>
            <p className="account-choice-counts">
              <span>이 기기 <em>{choice.localCount}개</em></span>
              <span>계정 <em>{choice.remoteCount}개</em></span>
            </p>
            <button
              className="settings-button"
              onClick={() => void resolveFirstLogin('merge')}
              type="button"
            >
              합치기 (추천)
            </button>
            <button
              className="settings-button settings-button--ghost"
              onClick={() => void resolveFirstLogin('account')}
              type="button"
            >
              계정 기록만 쓰기
            </button>
            <p className="settings-help">
              합치기를 고르면 두 곳의 기록이 모두 남고, 같은 기록은 나중에 고친 쪽으로 맞춰져요.
              계정 기록만 쓰기를 고르면 이 기기 기록은 백업 파일로 내려받은 뒤 이 기기에서 지워요.
            </p>
          </section>
        )}

        <section className="settings-card">
          <h2>☁️ 내 계정</h2>
          <p className="account-email">{account.user.email}</p>
          <p className={`account-sync account-sync--${sync.phase}`} role="status">
            {sync.phase === 'syncing' && '기록을 맞추는 중…'}
            {sync.phase === 'error' && (sync.message ?? '맞추지 못했어요.')}
            {(sync.phase === 'ok' || sync.phase === 'idle') &&
              (choice ? '위에서 방법을 고르면 기록을 맞춰요.' : `마지막으로 맞춘 때: ${formatAgo(sync.lastSyncedAt)}`)}
          </p>
          {sync.phase === 'ok' && sync.summary && (
            <p className="settings-help">
              받은 기록 {sync.summary.pulled}개 · 올린 기록 {sync.summary.pushed}개
              {sync.summary.photosUp + sync.summary.photosDown > 0 &&
                ` · 사진 ${sync.summary.photosUp + sync.summary.photosDown}장`}
            </p>
          )}
          {!choice && (
            <button
              className="settings-button"
              disabled={sync.phase === 'syncing'}
              onClick={() => void requestSync()}
              type="button"
            >
              {sync.phase === 'error' ? '다시 맞추기' : '지금 맞추기'}
            </button>
          )}
          <p className="settings-help">
            기록을 저장하거나 앱을 다시 열면 알아서 맞춰요. 같은 계정으로 로그인한 휴대폰·태블릿·컴퓨터에서
            같은 기록과 사진을 볼 수 있어요. 인터넷이 없을 때 쓴 기록은 다음에 연결되면 올라가요.
          </p>
        </section>

        <section className="settings-card">
          <h2>🚪 로그아웃</h2>
          <button
            className="settings-button settings-button--ghost"
            disabled={busy}
            onClick={() => void logout(false)}
            type="button"
          >
            로그아웃 (이 기기 기록은 남기기)
          </button>
          <button
            className="account-danger"
            disabled={busy}
            onClick={() => setWipeOpen(true)}
            type="button"
          >
            로그아웃하고 이 기기에서 기록 지우기
          </button>
          <p className="settings-help">
            다른 사람의 기기나 공용 컴퓨터라면 아래 버튼을 쓰세요. 계정에 올라간 기록은 지워지지 않아요.
          </p>
          {messageView}
        </section>

        <ConfirmDialog
          confirmLabel="지우고 로그아웃"
          description="이 기기의 기록·사진·설정을 지우고 로그아웃해요. 계정에 저장된 기록은 그대로라 다시 로그인하면 돌아와요."
          onCancel={() => setWipeOpen(false)}
          onClose={() => setWipeOpen(false)}
          onConfirm={() => void logout(true)}
          open={wipeOpen}
          title="이 기기에서 기록을 지울까요?"
          tone="danger"
        />
      </section>
    )
  }

  /* 로그인하지 않은 경우 */
  return (
    <section className="page settings-page account-page">
      <section className="settings-card account-intro">
        <h2>☁️ 계정으로 기기 간 연동</h2>
        <p className="settings-help">
          로그인하지 않아도 지금처럼 이 기기에서 쓸 수 있어요. 로그인하면 기록과 사진이 계정에도 저장돼서
          휴대폰을 바꾸거나 다른 기기에서도 같은 기록을 볼 수 있어요. 이 기기에 있던 기록은 로그인할 때
          계정으로 옮길 수 있어요.
        </p>
      </section>

      <form className="settings-card account-form" noValidate onSubmit={submit}>
        {mode !== 'reset' ? (
          <div className="settings-theme account-tabs" role="radiogroup" aria-label="로그인 또는 회원가입">
            {(
              [
                ['login', '로그인'],
                ['signup', '회원가입'],
              ] as const
            ).map(([value, label]) => (
              <button
                aria-checked={mode === value}
                className="settings-theme-option"
                key={value}
                onClick={() => {
                  setMode(value)
                  setMessage(null)
                }}
                role="radio"
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <h2>🔑 비밀번호 찾기</h2>
        )}

        <label className="account-field">
          <span>이메일</span>
          <input
            autoComplete="email"
            inputMode="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            type="email"
            value={email}
          />
        </label>
        {mode !== 'reset' && (
          <label className="account-field">
            <span>비밀번호{mode === 'signup' ? ` (${MIN_PASSWORD}자 이상)` : ''}</span>
            <input
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </label>
        )}
        <button className="settings-button" disabled={busy} type="submit">
          {busy
            ? '잠시만요…'
            : mode === 'login'
              ? '로그인'
              : mode === 'signup'
                ? '가입하기'
                : '재설정 메일 보내기'}
        </button>
        {messageView}
        <button
          className="account-link"
          onClick={() => {
            setMode(mode === 'reset' ? 'login' : 'reset')
            setMessage(null)
          }}
          type="button"
        >
          {mode === 'reset' ? '← 로그인으로 돌아가기' : '비밀번호를 잊었어요'}
        </button>
      </form>
    </section>
  )
}

export default AccountPage
