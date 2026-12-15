import { useEffect, useRef, useState } from 'react'
import { useRecords } from '../hooks/useRecords'
import {
  createBackupJson,
  formatBytes,
  getStorageUsage,
  importBackupJson,
  type StorageUsage,
} from '../utils/backup'
import { addDemoData, DEMO_COUNT, isDemoRecord, removeDemoData } from '../utils/demoData'
import { type ThemeSetting, useThemeSetting } from '../utils/theme'
import { previewSplash, SPLASH_OPTIONS, useSplashVariant } from '../utils/intro'
import { getBackupReminder, markBackedUp, usePersistState } from '../utils/safekeeping'
import './SettingsPage.css'

const THEME_OPTIONS: Array<{ value: ThemeSetting; label: string }> = [
  { value: 'system', label: '📱 기기 설정' },
  { value: 'light', label: '☀️ 밝게' },
  { value: 'dark', label: '🌙 새벽' },
]

function SettingsPage() {
  const { records } = useRecords()
  const [theme, setTheme] = useThemeSetting()
  const [splashVariant, setSplashVariant] = useSplashVariant()
  const [persist, requestPersist] = usePersistState()
  // 화면이 다시 그려질 때마다(백업 직후 포함) 새로 계산해요.
  const reminder = getBackupReminder(records)
  const demoCount = records.filter(isDemoRecord).length
  const [usage, setUsage] = useState<StorageUsage | null>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    void getStorageUsage().then((result) => {
      if (active) setUsage(result)
    })
    return () => {
      active = false
    }
  }, [message])

  function exportBackup() {
    const blob = new Blob([createBackupJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `matchday-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    markBackedUp(records)
    setMessage({ tone: 'ok', text: `기록 ${records.length}개를 파일로 저장했어요.` })
  }

  async function importBackup(file: File | undefined) {
    if (!file) return
    try {
      const result = importBackupJson(await file.text())
      setMessage({
        tone: 'ok',
        text: `가져오기 완료: 새 기록 ${result.added}개, 업데이트 ${result.updated}개, 그대로 ${result.skipped}개`,
      })
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : '가져오지 못했어요.',
      })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const textPercent = usage ? Math.min(100, Math.round(usage.textRatio * 100)) : 0
  const photoPercent =
    usage?.totalBytes !== undefined && usage.quotaBytes
      ? Math.min(100, Math.round((usage.totalBytes / usage.quotaBytes) * 1000) / 10)
      : undefined

  return (
    <section className="page settings-page">
      <section className="settings-card">
        <h2>💾 저장 공간</h2>
        {usage?.warning && (
          <p className="settings-warning" role="alert">
            저장 공간이 80% 넘게 찼어요. 백업 파일을 저장하고 오래된 사진을
            정리해 주세요.
          </p>
        )}
        <div className="settings-meter">
          <div className="settings-meter-label">
            <span>기록(글)</span>
            <span>
              {usage ? formatBytes(usage.textBytes) : '…'} / 약 5MB
            </span>
          </div>
          <div className="settings-meter-bar">
            <span style={{ width: `${Math.max(textPercent, 1)}%` }} />
          </div>
        </div>
        {photoPercent !== undefined && usage?.totalBytes !== undefined && (
          <div className="settings-meter">
            <div className="settings-meter-label">
              <span>사진 포함 전체</span>
              <span>
                {formatBytes(usage.totalBytes)} ({photoPercent}%)
              </span>
            </div>
            <div className="settings-meter-bar">
              <span style={{ width: `${Math.max(photoPercent, 1)}%` }} />
            </div>
          </div>
        )}
        <p className="settings-help">
          기록은 이 브라우저에만 저장돼요. 브라우저 데이터를 지우거나 시크릿
          모드를 닫으면 사라질 수 있어요.
        </p>
      </section>

      <section className="settings-card">
        <h2>🔒 영구 저장</h2>
        <p className={`settings-persist settings-persist--${persist}`} role="status">
          {persist === 'granted' && '✅ 브라우저가 “지우지 않기”를 허락했어요'}
          {persist === 'not-granted' && '⏳ 아직 허락받지 못했어요'}
          {persist === 'unsupported' && '이 브라우저는 영구 저장 요청을 지원하지 않아요'}
          {persist === 'checking' && '확인 중…'}
        </p>
        {persist === 'not-granted' && (
          <button
            className="settings-button"
            onClick={async () => {
              const result = await requestPersist()
              setMessage(
                result === 'granted'
                  ? { tone: 'ok', text: '영구 저장을 허락받았어요. 브라우저가 공간 정리할 때 매치데이 기록은 지우지 않아요.' }
                  : { tone: 'error', text: '브라우저가 아직 허락하지 않았어요. 앱으로 설치하거나 자주 쓰면 허락받기 쉬워요.' },
              )
            }}
            type="button"
          >
            “지우지 마세요” 요청하기
          </button>
        )}
        <p className="settings-help">
          저장 공간이 모자랄 때 브라우저가 매치데이 기록을 자동으로 지우지 않도록 부탁하는 기능이에요.
          크롬·엣지는 홈 화면에 설치했거나 자주 쓰는 사이트면 바로 허락해요. 다만 직접 사이트 데이터를
          지우거나 앱을 삭제하면 사라지니 백업 파일도 꼭 남겨 두세요.
        </p>
      </section>

      <section className="settings-card">
        <h2>🌙 화면 모드</h2>
        <div className="settings-theme" role="radiogroup" aria-label="화면 모드">
          {THEME_OPTIONS.map((option) => (
            <button
              aria-checked={theme === option.value}
              className="settings-theme-option"
              key={option.value}
              onClick={() => setTheme(option.value)}
              role="radio"
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="settings-help">
          새벽 모드는 밤에 집관할 때 눈이 덜 부시도록 배경을 새벽 하늘색으로 바꿔요.
          “기기 설정”을 고르면 휴대폰의 다크 모드를 따라가요.
        </p>
      </section>

      <section className="settings-card">
        <h2>🏟️ 시작 화면</h2>
        <div className="settings-theme settings-theme--splash" role="radiogroup" aria-label="시작 화면">
          {SPLASH_OPTIONS.map((option) => (
            <button
              aria-checked={splashVariant === option.value}
              className="settings-theme-option"
              key={option.value}
              onClick={() => {
                setSplashVariant(option.value)
                if (option.value !== 'off') previewSplash(option.value)
              }}
              role="radio"
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="settings-help">
          앱을 열 때마다 3~4초쯤 나오는 첫 화면이에요. 고르면 바로 미리 보여 줘요.
          화면을 누르면 언제든 건너뛸 수 있어요.
        </p>
      </section>

      <section className="settings-card settings-card--demo">
        <h2>🎬 시연용 예시 기록</h2>
        <p className="settings-help">
          발표·시연 때 쓰는 기능이에요. 26/27 시즌 예시 기록 {DEMO_COUNT}개와
          예시 선수 투표가 들어가서 캘린더·통계·농장이 채워진 모습을 볼 수 있어요.
          예시 티켓에는 “예시” 표시가 붙고, 내 기록은 그대로 남아요.
        </p>
        {demoCount > 0 ? (
          <button
            className="settings-button settings-button--ghost"
            onClick={() => {
              try {
                const removed = removeDemoData()
                setMessage({ tone: 'ok', text: `예시 기록 ${removed}개를 지웠어요. 내 기록은 그대로예요.` })
              } catch (error) {
                setMessage({ tone: 'error', text: error instanceof Error ? error.message : '지우지 못했어요.' })
              }
            }}
            type="button"
          >
            예시 기록만 지우기 ({demoCount}개)
          </button>
        ) : (
          <button
            className="settings-button"
            onClick={() => {
              try {
                const added = addDemoData()
                setMessage({ tone: 'ok', text: `예시 기록 ${added}개를 넣었어요. 홈과 캘린더에서 확인해 보세요.` })
              } catch (error) {
                setMessage({ tone: 'error', text: error instanceof Error ? error.message : '넣지 못했어요.' })
              }
            }}
            type="button"
          >
            예시 기록 채우기
          </button>
        )}
      </section>

      <section className="settings-card">
        <h2>📦 백업</h2>
        <p className={reminder.due ? 'settings-last-backup settings-last-backup--due' : 'settings-last-backup'}>
          {reminder.daysSince === null
            ? `아직 백업한 적이 없어요${reminder.myRecords > 0 ? ` (내 기록 ${reminder.myRecords}개)` : ''}.`
            : `마지막 백업: ${reminder.daysSince === 0 ? '오늘' : `${reminder.daysSince}일 전`}${
                reminder.newRecords > 0 ? ` · 그 뒤로 새 기록 ${reminder.newRecords}개` : ''
              }`}
        </p>
        <button className="settings-button" onClick={exportBackup} type="button">
          백업 파일 내보내기 (기록 {records.length}개)
        </button>
        <button
          className="settings-button settings-button--ghost"
          onClick={() => fileRef.current?.click()}
          type="button"
        >
          백업 파일 가져오기
        </button>
        <input
          accept="application/json,.json"
          hidden
          onChange={(event) => void importBackup(event.currentTarget.files?.[0])}
          ref={fileRef}
          type="file"
        />
        {message && (
          <p
            className={message.tone === 'ok' ? 'settings-message' : 'settings-message settings-message--error'}
            role="status"
          >
            {message.text}
          </p>
        )}
        <p className="settings-help">
          백업 파일에는 글·응원팀·내가 뽑은 선수가 들어가고 사진은 들어가지
          않아요. 가져오면 같은 기록은 더 최근에 고친 쪽이 남고, 새 기록은
          추가돼요.
        </p>
      </section>
    </section>
  )
}

export default SettingsPage
