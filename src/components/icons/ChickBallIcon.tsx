import PixelArt from '../common/PixelArt'
import { CHICK_BALL_ART, CHICK_BALL_PALETTE } from '../../constants/chickBallArt'

/** 축구공을 안은 병아리 픽셀 아이콘 (기록하기 버튼·헤더 로고) */
function ChickBallIcon({ size = 38, className }: { size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      height={size}
      shapeRendering="crispEdges"
      viewBox="0 0 16 16"
      width={size}
    >
      <PixelArt palette={CHICK_BALL_PALETTE} pixel={1} rows={CHICK_BALL_ART} />
    </svg>
  )
}

export { ChickBallIcon }
