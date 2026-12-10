import type { FarmStage } from '../constants/farm'
import PixelArt from './common/PixelArt'
import { CHICKEN_ART, CHICKEN_PALETTE } from '../constants/chickenArt'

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
      <PixelArt palette={CHICKEN_PALETTE} pixel={1} rows={CHICKEN_ART[stage]} />
    </svg>
  )
}

export default FarmChicken
