import PixelArt from './common/PixelArt'

// 16×16 픽셀 메달: r=리본, m=메달 색, h=하이라이트, o=테두리
const MEDAL = [
  '...rr......rr...',
  '...rrr....rrr...',
  '....rrr..rrr....',
  '.....rrrrrr.....',
  '......rrrr......',
  '.....oooooo.....',
  '...oommmmmmoo...',
  '..ommhhmmmmmmo..',
  '..omhhmmmmmmmo..',
  '.ommhmmmmmmmmmo.',
  '.ommmmmmmmmmmmo.',
  '.ommmmmmmmmmmmo.',
  '..ommmmmmmmmmo..',
  '..oommmmmmmmoo..',
  '....oommmmoo....',
  '......oooo......',
]

interface PixelBadgeProps {
  color: string
  emoji: string
  earned: boolean
  size?: number
}

function PixelBadge({ color, emoji, earned, size = 64 }: PixelBadgeProps) {
  const palette = earned
    ? { r: '#e5484d', m: color, h: 'rgba(255,255,255,0.55)', o: '#3b2a1a' }
    : { r: '#c9bfae', m: '#e6dfd2', h: '#f3eee5', o: '#b5a993' }
  return (
    <span className="pixel-badge" style={{ width: size, height: size }}>
      <svg aria-hidden="true" height={size} shapeRendering="crispEdges" viewBox="0 0 16 16" width={size}>
        <PixelArt palette={palette} pixel={1} rows={MEDAL} />
      </svg>
      <span
        className={earned ? 'pixel-badge-emoji' : 'pixel-badge-emoji pixel-badge-emoji--locked'}
        style={{ fontSize: Math.round(size * 0.3) }}
      >
        {earned ? emoji : '🔒'}
      </span>
    </span>
  )
}

export default PixelBadge
