import { getCompetitionColor } from '../constants/competitionColors'
import { toKoreanTeamName } from '../constants/teams'
import type { MatchRecord } from '../types'
import { getAutoTags } from './records'
import {
  formatRecordDateTime,
  getCompetitionName,
  getCompetitionShortName,
} from './recordList'

const WIDTH = 1080
const FONT =
  "Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"

export function font(size: number, weight = 500): string {
  return `${weight} ${size}px ${FONT}`
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
}

/** 한 줄에 넘치면 말줄임(…) */
export function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text
  const chars = Array.from(text)
  while (chars.length > 0 && ctx.measureText(`${chars.join('')}…`).width > maxWidth) {
    chars.pop()
  }
  return `${chars.join('')}…`
}

/** 최대 maxLines 줄로 나눠요. */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = []
  let line = ''
  for (const char of Array.from(text.replace(/\s+/g, ' '))) {
    if (ctx.measureText(line + char).width > maxWidth && line) {
      lines.push(line)
      line = char.trimStart()
      if (lines.length === maxLines) break
    } else {
      line += char
    }
  }
  if (lines.length < maxLines && line) lines.push(line)
  if (lines.length === maxLines) {
    const used = lines.join('').length
    if (used < text.replace(/\s+/g, ' ').length) {
      lines[maxLines - 1] = fitText(ctx, `${lines[maxLines - 1]}…`, maxWidth)
    }
  }
  return lines
}

/** 팀 이름은 띄어쓰기 기준으로 최대 2줄 */
function splitTeamName(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
): string[] {
  if (ctx.measureText(name).width <= maxWidth) return [name]
  const words = name.split(' ')
  if (words.length > 1) {
    let best: string[] = [name]
    let bestWidth = Number.POSITIVE_INFINITY
    for (let index = 1; index < words.length; index += 1) {
      const lines = [words.slice(0, index).join(' '), words.slice(index).join(' ')]
      const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
      if (width < bestWidth) {
        best = lines
        bestWidth = width
      }
    }
    return best.map((line) => fitText(ctx, line, maxWidth))
  }
  return wrapText(ctx, name, maxWidth, 2)
}

function loadImage(url: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(undefined)
    image.src = url
  })
}

/**
 * 기록 한 장을 1080×1350 PNG 티켓 이미지로 그려요.
 * 사진은 기기 안(IndexedDB)의 대표 사진만 쓰고, 외부 이미지(엠블럼)는 쓰지 않아요.
 */
export async function renderTicketImage(
  record: MatchRecord,
  coverUrl?: string,
): Promise<Blob> {
  const cover = coverUrl ? await loadImage(coverUrl) : undefined
  const HEIGHT = cover ? 1350 : 1080
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not supported.')
  if (document.fonts?.ready) await document.fonts.ready

  const color = getCompetitionColor(record.competition)
  const margin = 72
  const ticketX = margin
  const ticketY = margin
  const ticketW = WIDTH - margin * 2
  const ticketH = HEIGHT - margin * 2
  const stubH = 200

  // 배경
  ctx.fillStyle = '#fdf6e3'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // 티켓 몸통
  ctx.save()
  ctx.shadowColor = 'rgba(59, 42, 26, 0.18)'
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 12
  roundRect(ctx, ticketX, ticketY, ticketW, ticketH, 40)
  ctx.fillStyle = '#fffaf0'
  ctx.fill()
  ctx.restore()

  // 위쪽 리그 색 띠
  ctx.save()
  roundRect(ctx, ticketX, ticketY, ticketW, ticketH, 40)
  ctx.clip()
  ctx.fillStyle = color.background
  ctx.fillRect(ticketX, ticketY, ticketW, stubH)
  ctx.restore()

  ctx.fillStyle = color.text
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = font(30, 600)
  ctx.fillText('MATCHDAY TICKET', ticketX + 56, ticketY + 78)
  ctx.font = font(64, 600)
  ctx.fillText(getCompetitionShortName(record.competition), ticketX + 56, ticketY + 158)
  ctx.textAlign = 'right'
  if (record.round !== undefined) {
    ctx.font = font(64, 600)
    ctx.fillText(`R${record.round}`, ticketX + ticketW - 56, ticketY + 158)
  }
  ctx.font = font(30, 500)
  ctx.fillText(
    record.watchType === 'home' ? '📺 집관' : '🍻 단관',
    ticketX + ticketW - 56,
    ticketY + 78,
  )

  // 절취선 (양쪽 반원 + 점선)
  const cutY = ticketY + stubH
  ctx.fillStyle = '#fdf6e3'
  for (const x of [ticketX, ticketX + ticketW]) {
    ctx.beginPath()
    ctx.arc(x, cutY, 26, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = '#d6c9ad'
  ctx.lineWidth = 4
  ctx.setLineDash([14, 12])
  ctx.beginPath()
  ctx.moveTo(ticketX + 40, cutY)
  ctx.lineTo(ticketX + ticketW - 40, cutY)
  ctx.stroke()
  ctx.setLineDash([])

  const contentX = ticketX + 56
  const contentW = ticketW - 112
  let y = cutY + 70

  // 날짜·대회
  ctx.textAlign = 'left'
  ctx.fillStyle = '#8a7660'
  ctx.font = font(30, 500)
  ctx.fillText(
    fitText(
      ctx,
      `${getCompetitionName(record.competition)} · ${formatRecordDateTime(record)}`,
      contentW,
    ),
    contentX,
    y,
  )
  y += 50

  // 대진·점수
  const homeName = toKoreanTeamName(record.homeTeam)
  const awayName = toKoreanTeamName(record.awayTeam)
  const hasScore = record.homeScore !== undefined || record.awayScore !== undefined
  const scoreText = hasScore
    ? `${record.homeScore ?? '-'} : ${record.awayScore ?? '-'}`
    : 'VS'
  const centerX = WIDTH / 2
  ctx.fillStyle = '#3b2a1a'
  ctx.font = font(84, 600)
  ctx.textAlign = 'center'
  ctx.fillText(scoreText, centerX, y + 100)
  const scoreW = ctx.measureText(scoreText).width
  const sideW = (contentW - scoreW) / 2 - 32
  ctx.font = font(42, 600)
  for (const [name, x] of [
    [homeName, contentX + sideW / 2],
    [awayName, contentX + contentW - sideW / 2],
  ] as const) {
    const lines = splitTeamName(ctx, name, sideW)
    const startY = y + 86 - (lines.length - 1) * 26
    lines.forEach((line, index) => ctx.fillText(line, x, startY + index * 52))
  }
  y += 190

  // 대표 사진
  const photoH = cover ? 340 : 0
  if (cover) {
    ctx.save()
    roundRect(ctx, contentX, y, contentW, photoH, 28)
    ctx.clip()
    const scale = Math.max(contentW / cover.width, photoH / cover.height)
    const drawW = cover.width * scale
    const drawH = cover.height * scale
    ctx.drawImage(
      cover,
      contentX + (contentW - drawW) / 2,
      y + (photoH - drawH) / 2,
      drawW,
      drawH,
    )
    ctx.restore()
    y += photoH + 60
  }

  // 별점
  ctx.textAlign = 'left'
  ctx.font = font(48, 500)
  ctx.fillStyle = '#f5a623'
  const filled = '★'.repeat(record.rating)
  ctx.fillText(filled, contentX, y + 10)
  const filledW = ctx.measureText(filled).width
  ctx.fillStyle = '#e3d8c2'
  ctx.fillText('★'.repeat(5 - record.rating), contentX + filledW, y + 10)
  y += 80

  // 제목
  ctx.fillStyle = '#3b2a1a'
  ctx.font = font(56, 600)
  const titleLines = wrapText(ctx, record.title, contentW, cover ? 1 : 2)
  for (const line of titleLines) {
    ctx.fillText(line, contentX, y + 10)
    y += 72
  }

  // 한줄평 또는 내용
  const note = record.template?.oneLiner || record.content
  const bottomLimit = ticketY + ticketH - 150
  if (note && y + 40 < bottomLimit) {
    ctx.fillStyle = '#6b5640'
    ctx.font = font(34, 400)
    const maxLines = Math.max(1, Math.min(cover ? 2 : 5, Math.floor((bottomLimit - y) / 50)))
    for (const line of wrapText(ctx, note, contentW, maxLines)) {
      ctx.fillText(line, contentX, y + 20)
      y += 50
    }
  }

  // 태그
  const tags = [
    ...getAutoTags(record),
    ...record.keywords.map((keyword) => `#${keyword}`),
  ]
  ctx.font = font(28, 500)
  let tagX = contentX
  const tagY = ticketY + ticketH - 100
  for (const tag of tags) {
    const tagW = ctx.measureText(tag).width + 36
    if (tagX + tagW > contentX + contentW) break
    roundRect(ctx, tagX, tagY - 38, tagW, 54, 27)
    ctx.fillStyle = '#f3ecdc'
    ctx.fill()
    ctx.fillStyle = '#6b5640'
    ctx.fillText(tag, tagX + 18, tagY)
    tagX += tagW + 12
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image export failed.'))),
      'image/png',
    )
  })
}

/** 휴대폰이면 공유 시트, 아니면 PNG 파일로 내려받기 */
export async function saveTicketImage(blob: Blob, fileName: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: 'image/png' })
  const isTouch = window.matchMedia?.('(pointer: coarse)').matches
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'shared'
      }
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
