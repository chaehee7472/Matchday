import { Link } from 'react-router-dom'
import PixelArt from '../components/common/PixelArt'
import { PIXEL_PALETTE } from '../components/common/pixelPalette'
import { ROUTES } from '../constants/routes'
import { ChickBallIcon } from '../components/icons/ChickBallIcon'

const REFEREE = [
  '......HHHH......',
  '.....HHHHHH.....',
  '.....HSSSSH.....',
  '.....SESSES.....',
  '.....SSSSSS.....',
  '......SSGGG.....',
  '.......SS.......',
  '....KKYYYYKK....',
  '....KKKKKKKKK...',
  '....KKKKKKKKKK..',
  '.....KKKKKK.KK..',
  '.....KKKKKK.KK..',
  '.....KKKKKK.SS..',
  '.....KKKKKK.SS..',
  '.....PPPPPP.....',
  '.....PPPPPP.....',
  '.....PP..PP.....',
  '.....SS..SS.....',
  '.....OO..OO.....',
  '.....OO..OO.....',
  '....BBB..BBB....',
]

const FLAG_ARM = [
  'RRYYRRYY.D',
  'RRYYRRYY.D',
  'YYRRYYRRD.',
  'YYRRYYRRD.',
  'RRYYRRYYD.',
  'RRYYRRYYD.',
  '.......DS.',
  '.......SK.',
  '........KK',
  '........KK',
  '........KK',
]

function NotFoundPage() {
  return (
    <section
      aria-labelledby="not-found-title"
      className="common-state common-state--not-found"
    >
      <div className="not-found-scene">
      <svg
        aria-hidden="true"
        className="referee-illustration"
        height="192"
        shapeRendering="crispEdges"
        viewBox="0 0 150 192"
        width="150"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g className="referee-flag-arm">
          <PixelArt
            rows={FLAG_ARM}
            palette={PIXEL_PALETTE}
            pixel={6}
            offsetX={3}
            offsetY={7}
          />
        </g>
        <PixelArt
          rows={REFEREE}
          palette={PIXEL_PALETTE}
          pixel={6}
          offsetX={8}
          offsetY={10}
        />
        <g className="referee-whistle" fill={PIXEL_PALETTE.V}>
          <rect x="120" y="84" width="12" height="6" />
          <rect x="126" y="96" width="18" height="6" />
          <rect x="120" y="108" width="12" height="6" />
        </g>
        <rect x="60" y="186" width="78" height="6" fill="#E1E7D6" />
      </svg>
        <div aria-hidden="true" className="lost-chick">
          <span className="lost-chick-bubble">?</span>
          <ChickBallIcon className="lost-chick-art" size={64} />
        </div>
      </div>
      <h1 className="common-state-title" id="not-found-title">
        페이지를 찾을 수 없어요
      </h1>
      <p className="common-state-description">
        삐익, 오프사이드! 병아리도 길을 잃은 주소예요.
        {'\n'}홈으로 돌아가서 다시 시작해요.
      </p>
      <div className="common-state-actions">
        <Link
          className="common-state-button common-state-button--primary"
          to={ROUTES.home}
        >
          홈으로
        </Link>
      </div>
    </section>
  )
}

export default NotFoundPage
