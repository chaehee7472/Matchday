import PixelArt from './common/PixelArt'

// 작은 농장 픽셀 아이콘들 (12×12)
const PALETTE: Record<string, string> = {
  o: '#3B2A1A',
  r: '#D9534F',
  d: '#A93A33',
  w: '#FFF8E7',
  y: '#F5C518',
  g: '#4C9A2A',
  l: '#8FD16A',
  b: '#A9773C',
}

const BARN = [
  '.....oo.....',
  '....orro....',
  '...orrrro...',
  '..orrwwrro..',
  '.orrrwwrrro.',
  'oooooooooooo',
  '.orrrrrrrro.',
  '.orwwwwwwro.',
  '.orwdwwdwro.',
  '.orwwddwwro.',
  '.orwdwwdwro.',
  '.oooooooooo.',
]

const SPROUT = [
  '............',
  '..ll....ll..',
  '.llll..llll.',
  '.lggll.lggl.',
  '..lggllggl..',
  '....lggl....',
  '.....gg.....',
  '.....gg.....',
  '.....gg.....',
  '...bbbbbb...',
  '..bbbbbbbb..',
  '............',
]

const CORN = [
  '.....g......',
  '....yyy.....',
  '...yyyyy....',
  '...yoyoy....',
  '...yyyyy.l..',
  '..lyoyoyll..',
  '..lyyyyyl...',
  '...lyoyl....',
  '...lyyyl....',
  '....lyl.....',
  '....ll......',
  '............',
]

const ICONS = { barn: BARN, sprout: SPROUT, corn: CORN }

interface FarmIconProps {
  name: keyof typeof ICONS
  size?: number
}

function FarmIcon({ name, size = 24 }: FarmIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={`farm-icon farm-icon--${name}`}
      height={size}
      shapeRendering="crispEdges"
      viewBox="0 0 12 12"
      width={size}
    >
      <PixelArt palette={PALETTE} pixel={1} rows={ICONS[name]} />
    </svg>
  )
}

export default FarmIcon
