import type { FarmStage } from '../constants/farm'
import PixelArt from './common/PixelArt'

// 16×16 픽셀아트. 글자 하나가 한 칸이고 '.'은 빈칸이에요.
const PALETTE: Record<string, string> = {
  o: '#3B2A1A',
  e: '#FFF3D6',
  s: '#E8C98A',
  y: '#FFD23F',
  b: '#F28C28',
  k: '#1F1A14',
  w: '#FFFFFF',
  g: '#E2DCCF',
  r: '#E5484D',
  n: '#132257',
  R: '#D9534F',
  f: '#F28C28',
}

const EGG = [
  '................',
  '......oooo......',
  '.....oeeeeo.....',
  '....oeeeseeo....',
  '...oeeeeeeeeo...',
  '...oeseeeeeeo...',
  '..oeeeeeeseeeo..',
  '..oeeeeeeeeeeo..',
  '..oeeseeeeeeeo..',
  '..oeeeeeeeseeo..',
  '..oeeeeeeeeeeo..',
  '...oeeeseeeeo...',
  '...oeeeeeeeeo...',
  '....oeeeeeeo....',
  '.....oooooo.....',
  '................',
]

const CHICK = [
  '................',
  '................',
  '......oooo......',
  '.....oyyyyo.....',
  '....oyyyyyyo....',
  '....oykyyyyo....',
  '...bbyyyyyyo....',
  '....oyyyyyyoo...',
  '...oyyyyyyyyyo..',
  '..oyyyyyyyyyyo..',
  '..oyyyyyyyyyyo..',
  '..oyyyyyyyyyo...',
  '...oyyyyyyyo....',
  '....ooooooo.....',
  '.....f...f......',
  '....ff..ff......',
]

const HEN = [
  '......rr........',
  '.....rrrr.......',
  '.....owwwo......',
  '....owwwwwo.....',
  '....owkwwwo.....',
  '...bbwwwwwo.....',
  '....rowwwwo..oo.',
  '.....owwwwwoowwo',
  '....owwwwwwwwwwo',
  '...owwwwgwwwwwo.',
  '...owwwggwwwwwo.',
  '...owwwwwwwwwo..',
  '....owwwwwwwo...',
  '.....ooooooo....',
  '......f...f.....',
  '.....ff..ff.....',
]

const FIGHTER = [
  '......rr........',
  '.....rrrr.......',
  '.....owwwo......',
  '....nnnnnnn.....',
  '....owkkwwo.....',
  '...bbwwwwwo.....',
  '....rowwwwo..oo.',
  '.RR..owwwwwoowwo',
  'RRRRowwwwwwwwwwo',
  'RRRowwwwgwwwwwo.',
  '.R.owwwggwwwwwo.',
  '...owwwwwwwwwoRR',
  '....owwwwwwwoRRR',
  '.....ooooooo..R.',
  '......f...f.....',
  '.....ff..ff.....',
]

const ART: Record<FarmStage, string[]> = {
  알: EGG,
  병아리: CHICK,
  닭: HEN,
  쌈닭: FIGHTER,
}

interface FarmChickenProps {
  stage: FarmStage
  size?: number
}

function FarmChicken({ stage, size = 96 }: FarmChickenProps) {
  return (
    <svg
      aria-label={`${stage} 단계`}
      className={`farm-chicken farm-chicken--${stage}`}
      height={size}
      role="img"
      shapeRendering="crispEdges"
      viewBox="0 0 16 16"
      width={size}
    >
      <PixelArt palette={PALETTE} pixel={1} rows={ART[stage]} />
    </svg>
  )
}

export default FarmChicken
