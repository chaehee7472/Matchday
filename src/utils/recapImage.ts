import { CHICKEN_ART, CHICKEN_PALETTE } from '../constants/chickenArt'
import { getFarmStageInfo } from '../constants/farm'
import { CURRENT_SEASON } from '../constants/leagues'
import { toKoreanTeamName } from '../constants/teams'
import type { MatchRecord } from '../types'
import type { BadgeStatus } from './badges'
import { calculateEplProgress, isDawnRecord } from './records'
import { fitText, font, roundRect } from './ticketImage'
import { formatSeasonLabel } from './stats'

export interface SeasonRecap {
  season: string
  total: number
  homeCount: number
  venueCount: number
  dawnCount: number
  eplRounds: number
  eplPercent: number
  averageRating: number
  topTeam?: { name: string; count: number }
  bestRecord?: MatchRecord
  badgeCount: number
  badgeTotal: number
}

export function calculateSeasonRecap(
  allRecords: MatchRecord[],
  badges: BadgeStatus[],
  season = CURRENT_SEASON,
): SeasonRecap {
  const records = allRecords.filter((record) => record.season === season)
  const progress = calculateEplProgress(allRecords, season)
  const teamCounts = new Map<string, number>()
  for (const record of records) {
    for (const team of [record.homeTeam, record.awayTeam]) {
      const name = toKoreanTeamName(team)
      teamCounts.set(name, (teamCounts.get(name) ?? 0) + 1)
    }
  }
  const top = [...teamCounts.entries()].sort((a, b) => b[1] - a[1])[0]
  const bestRecord = [...records].sort(
    (a, b) => b.rating - a.rating || b.matchDate.localeCompare(a.matchDate),
  )[0]
  const ratingSum = records.reduce((sum, record) => sum + record.rating, 0)
  return {
    season,
    total: records.length,
    homeCount: records.filter((record) => record.watchType === 'home').length,
    venueCount: records.filter((record) => record.watchType === 'venue').length,
    dawnCount: records.filter(isDawnRecord).length,
    eplRounds: progress.rounds,
    eplPercent: progress.percentage,
    averageRating: records.length ? Math.round((ratingSum / records.length) * 10) / 10 : 0,
    topTeam: top ? { name: top[0], count: top[1] } : undefined,
    bestRecord,
    badgeCount: badges.filter((badge) => badge.earned).length,
    badgeTotal: badges.length,
  }
}

const WIDTH = 1080
const HEIGHT = 1350

/** 시즌 결산 카드 1080×1350 PNG */
export async function renderRecapImage(recap: SeasonRecap, todayLabel: string): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not supported.')
  if (document.fonts?.ready) await document.fonts.ready

  // 배경: 새벽 하늘 → 잔디
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  sky.addColorStop(0, '#1b2a5e')
  sky.addColorStop(0.55, '#2c3e8f')
  sky.addColorStop(1, '#3a7d22')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  // 별
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  for (let index = 0; index < 40; index += 1) {
    const x = (index * 197) % WIDTH
    const y = (index * 113) % 420
    ctx.fillRect(x, y, index % 3 === 0 ? 6 : 4, index % 3 === 0 ? 6 : 4)
  }

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffd23f'
  ctx.font = font(32, 500)
  ctx.textAlign = 'left'
  ctx.fillText('MATCHDAY SEASON RECAP', 72, 110)
  ctx.fillStyle = '#ffffff'
  ctx.font = font(76, 600)
  ctx.fillText(`${formatSeasonLabel(recap.season)} 결산`, 72, 200)
  ctx.fillStyle = '#c9d1ef'
  ctx.font = font(30, 400)
  ctx.fillText(`${todayLabel} 기준 · 나의 집관 기록`, 72, 252)

  // 농장 닭 픽셀아트
  const stage = getFarmStageInfo(recap.eplRounds)
  const pixel = 13
  const artX = WIDTH - 72 - 16 * pixel
  const artY = 70
  CHICKEN_ART[stage.stage].forEach((row, rowIndex) => {
    Array.from(row).forEach((char, column) => {
      if (char === '.') return
      ctx.fillStyle = CHICKEN_PALETTE[char]
      ctx.fillRect(artX + column * pixel, artY + rowIndex * pixel, pixel, pixel)
    })
  })
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff4c2'
  ctx.font = font(26, 500)
  ctx.fillText(`${stage.emoji} ${stage.stage} 단계`, artX + 8 * pixel, artY + 16 * pixel + 40)

  // 큰 숫자 카드
  const cardX = 72
  const cardW = WIDTH - 144
  let y = 330
  roundRect(ctx, cardX, y, cardW, 220, 36)
  ctx.fillStyle = '#fffaf0'
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.fillStyle = '#6b5e50'
  ctx.font = font(32, 400)
  ctx.fillText('이번 시즌 본 경기', cardX + 48, y + 74)
  ctx.fillStyle = '#1b2a5e'
  ctx.font = font(120, 600)
  ctx.fillText(String(recap.total), cardX + 48, y + 186)
  const totalW = ctx.measureText(String(recap.total)).width
  ctx.font = font(44, 500)
  ctx.fillText('경기', cardX + 64 + totalW, y + 184)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#3a7d22'
  ctx.font = font(36, 500)
  ctx.fillText(`📺 집관 ${recap.homeCount}`, cardX + cardW - 48, y + 112)
  ctx.fillStyle = '#c8501a'
  ctx.fillText(`🍻 단관 ${recap.venueCount}`, cardX + cardW - 48, y + 170)
  y += 250

  // 작은 타일 4개 (2×2)
  const tiles: Array<[string, string]> = [
    ['🌽 EPL 진행도', `${recap.eplRounds}R · ${recap.eplPercent}%`],
    ['🌙 새벽 경기', `${recap.dawnCount}경기`],
    ['⭐ 평균 별점', recap.averageRating.toFixed(1)],
    ['🎖️ 모은 배지', `${recap.badgeCount} / ${recap.badgeTotal}`],
  ]
  const tileW = (cardW - 24) / 2
  const tileH = 170
  tiles.forEach(([label, value], index) => {
    const tx = cardX + (index % 2) * (tileW + 24)
    const ty = y + Math.floor(index / 2) * (tileH + 24)
    roundRect(ctx, tx, ty, tileW, tileH, 28)
    ctx.fillStyle = 'rgba(255,250,240,0.14)'
    ctx.fill()
    ctx.textAlign = 'left'
    ctx.fillStyle = '#e6eaf8'
    ctx.font = font(28, 400)
    ctx.fillText(label, tx + 32, ty + 60)
    ctx.fillStyle = '#ffffff'
    ctx.font = font(52, 600)
    ctx.fillText(fitText(ctx, value, tileW - 64), tx + 32, ty + 132)
  })
  y += tileH * 2 + 24 + 44

  // 최애 팀·베스트 경기
  roundRect(ctx, cardX, y, cardW, 236, 32)
  ctx.fillStyle = '#fff1b8'
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.fillStyle = '#7a5a00'
  ctx.font = font(28, 400)
  ctx.fillText('👀 가장 많이 본 팀', cardX + 40, y + 58)
  ctx.fillStyle = '#3b2a1a'
  ctx.font = font(40, 600)
  ctx.fillText(
    fitText(ctx, recap.topTeam ? `${recap.topTeam.name} · ${recap.topTeam.count}경기` : '-', cardW - 80),
    cardX + 40,
    y + 112,
  )
  ctx.fillStyle = '#7a5a00'
  ctx.font = font(28, 400)
  ctx.fillText('🏆 베스트 경기', cardX + 40, y + 166)
  const best = recap.bestRecord
  ctx.fillStyle = '#3b2a1a'
  ctx.font = font(32, 500)
  ctx.fillText(
    fitText(
      ctx,
      best
        ? `${toKoreanTeamName(best.homeTeam)} ${best.homeScore ?? ''}${best.homeScore !== undefined ? ':' : 'vs'}${best.awayScore ?? ''} ${toKoreanTeamName(best.awayTeam)} · ${'★'.repeat(best.rating)}`
        : '-',
      cardW - 80,
    ),
    cardX + 40,
    y + 212,
  )

  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = font(26, 400)
  ctx.fillText('⚽ 매치데이 · 해외축구 집관 기록', WIDTH / 2, HEIGHT - 48)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image export failed.'))), 'image/png')
  })
}
