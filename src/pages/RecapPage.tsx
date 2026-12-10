import { useEffect, useMemo, useState } from 'react'
import { EmptyState } from '../components/common'
import { ROUTES } from '../constants/routes'
import { useRecords } from '../hooks/useRecords'
import { useAwards } from '../utils/awards'
import { calculateBadges } from '../utils/badges'
import { toKstDayjs } from '../utils/date'
import { calculateSeasonRecap, renderRecapImage } from '../utils/recapImage'
import { useSettings } from '../utils/settings'
import { saveTicketImage } from '../utils/ticketImage'
import './RecapPage.css'

function RecapPage() {
  const { records } = useRecords()
  const { awards } = useAwards()
  const { settings } = useSettings()
  const [imageUrl, setImageUrl] = useState<string>()
  const [blob, setBlob] = useState<Blob>()
  const [status, setStatus] = useState<'idle' | 'done' | 'error'>('idle')
  const [today] = useState(() => toKstDayjs(new Date().toISOString()).format('YYYY.MM.DD'))

  const recap = useMemo(
    () =>
      calculateSeasonRecap(
        records,
        calculateBadges({ records, awards, favoriteTeam: settings.favoriteTeam }),
      ),
    [awards, records, settings.favoriteTeam],
  )

  useEffect(() => {
    if (recap.total === 0) return
    let active = true
    let url: string | undefined
    renderRecapImage(recap, today)
      .then((result) => {
        if (!active) return
        url = URL.createObjectURL(result)
        setBlob(result)
        setImageUrl(url)
      })
      .catch(() => {
        if (active) setStatus('error')
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [recap, today])

  if (recap.total === 0) {
    return (
      <section className="page recap-page">
        <EmptyState
          action={{ label: '첫 기록 남기기', to: ROUTES.matches }}
          description="이번 시즌 경기를 기록하면 결산 카드를 만들 수 있어요."
          title="아직 결산할 기록이 없어요"
        />
      </section>
    )
  }

  return (
    <section className="page recap-page">
      <p className="recap-intro">이번 시즌 기록을 한 장으로 모았어요. 저장해서 친구에게 자랑해 보세요.</p>
      <div className="recap-preview">
        {imageUrl ? (
          <img alt="시즌 결산 카드 미리보기" src={imageUrl} />
        ) : (
          <p className="recap-loading">카드를 그리는 중이에요…</p>
        )}
      </div>
      <button
        className="recap-save"
        disabled={!blob}
        onClick={async () => {
          if (!blob) return
          try {
            await saveTicketImage(blob, `matchday-recap-${recap.season}.png`)
            setStatus('done')
          } catch {
            setStatus('error')
          }
        }}
        type="button"
      >
        {status === 'done' ? '✅ 저장했어요' : '📜 결산 카드 저장·공유'}
      </button>
      {status === 'error' && <p className="recap-error" role="alert">카드를 저장하지 못했어요. 다시 눌러 주세요.</p>}
    </section>
  )
}

export default RecapPage
