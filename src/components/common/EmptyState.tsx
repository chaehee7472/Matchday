import { Link } from 'react-router-dom'
import PixelArt from './PixelArt'
import { PIXEL_PALETTE } from './pixelPalette'

export type EmptyStateAction =
  | { label: string; onClick: () => void; to?: never }
  | { label: string; to: string; onClick?: never }

export type EmptyStateVariant = 'manager' | 'note'

interface EmptyStateProps {
  icon?: string
  title: string
  description?: string
  action?: EmptyStateAction
  variant?: EmptyStateVariant
}

const MANAGER = [
  '......AAAA......',
  '.....AAAAAA.....',
  '.....ASSSSA.....',
  '.....SESSES.....',
  '.....SSSSSS.....',
  '......SMMS......',
  '.......SS.......',
  '....CCWTTWCC....',
  '...CCCCWTWCCC...',
  '..CCNNNGGNNNCC..',
  '..CSNWWWWWWNSC..',
  '..C.NWLLLLWN.C..',
  '..C.NWWWWWWN.C..',
  '..C.NWLLLLWN.C..',
  '....NNNNNNNN....',
  '.....CCCCCC.....',
  '.....CCCCCC.....',
  '.....KK..KK.....',
  '.....KK..KK.....',
  '....BBB..BBB....',
]

const NOTE = [
  '..BBBBBBBBBBBB..BBBBBBBBBBBB..',
  '.BWWWWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWVVWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWVVWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWWWWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWLLLLLLLLLLWBBWLLLLLLLLLLWB.',
  '.BWWWWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWLLLLLLLLLLWBBWLLLLLLLLLLWB.',
  '.BWWWWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWLLLLLLLLLLWBBWLLLLLLLLLLWB.',
  '.BWWWWWWWWWWWWBBWWWWWWWWWWWWB.',
  '.BWLLLLLLLLLLWBBWLLLLLLLLLLWB.',
  '.BWWWWWWWWWWWWBBWWWWWWWWWWWWB.',
  '..BBBBBBBBBBBBBBBBBBBBBBBBBB..',
  '..............................',
  '......BBBBBBBBBBBBBBBBB.......',
  '......BRRYYYYYYYYYYYYSSEB.....',
  '......BBBBBBBBBBBBBBBBB.......',
]

interface EmptyArtwork {
  rows: string[]
  pixel: number
  width: number
  height: number
  cursorX: number
  cursorY: number
  title: string
  description: string
}

function EmptyState({
  icon = '⚽',
  title,
  description,
  action,
  variant = 'manager',
}: EmptyStateProps) {
  const isManager = variant === 'manager'
  const artwork: EmptyArtwork = isManager
    ? {
        rows: MANAGER,
        pixel: 6,
        width: 96,
        height: 126,
        cursorX: 6,
        cursorY: 11,
        title: '감독 노트가 아직 비어 있어요',
        description: '경기를 기록하면 노트에\n한 줄씩 쌓여요.',
      }
    : {
        rows: NOTE,
        pixel: 7,
        width: 210,
        height: 126,
        cursorX: 17,
        cursorY: 4,
        title: '집관 노트가 아직 비어 있어요',
        description: '첫 경기를 기록하면\n첫 페이지가 채워져요.',
      }

  return (
    <section
      className={`common-state common-state--empty common-state--empty-${variant}`}
    >
      <svg
        aria-hidden="true"
        className="empty-illustration"
        data-icon={icon}
        height={artwork.height}
        shapeRendering="crispEdges"
        viewBox={`0 0 ${artwork.width} ${artwork.height}`}
        width={artwork.width}
        xmlns="http://www.w3.org/2000/svg"
      >
        <PixelArt
          rows={artwork.rows}
          palette={PIXEL_PALETTE}
          pixel={artwork.pixel}
        />
        {isManager && (
          <rect
            x={2 * artwork.pixel}
            y={20 * artwork.pixel}
            width={12 * artwork.pixel}
            height={artwork.pixel}
            fill="#E1E7D6"
          />
        )}
        <rect
          className="empty-cursor"
          x={artwork.cursorX * artwork.pixel}
          y={artwork.cursorY * artwork.pixel}
          width={artwork.pixel}
          height={artwork.pixel}
          fill={PIXEL_PALETTE.V}
        />
      </svg>
      <h2 className="common-state-title">
        {title || artwork.title}
      </h2>
      {(description || artwork.description) && (
        <p className="common-state-description">
          {description || artwork.description}
        </p>
      )}
      {action && (
        <div className="common-state-actions">
          {'to' in action && action.to ? (
            <Link
              className="common-state-button common-state-button--primary"
              to={action.to}
            >
              {action.label}
            </Link>
          ) : (
            <button
              className="common-state-button common-state-button--primary"
              onClick={action.onClick}
              type="button"
            >
              {action.label}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export default EmptyState
