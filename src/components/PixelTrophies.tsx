import PixelArt from './common/PixelArt'
import './PixelTrophies.css'

export const PL_AWARDS_URL = 'https://www.premierleague.com/news/83956'

// 원통 트로피 픽셀아트 (12×26). B=몸통색, L=밝은 면, D=그림자, P=보라 받침, Q=보라 그림자, S=별 장식
const TROPHY = [
  '...LLLLLL...',
  '.LLBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBSSBBBD.',
  '.LBBSSSSBBD.',
  '.LBSSSSSSBD.',
  '.LBBSSSSBBD.',
  '.LBBSBBSBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBBD.',
  '.LBBBBBBBPD.',
  '.LBBBBBBPPD.',
  '.PPBBBBPPPQ.',
  '.PPPPBBPPPQ.',
  '.PPPPPPPPPQ.',
  '.PPPPPPPPPQ.',
  '.PPPPPPPPPQ.',
  '.PPPPPPPPPQ.',
  '..PPPPPPPQ..',
  '............',
]

const TROPHIES = [
  { label: 'PLAYER', body: '#5ec8f0', light: '#9fe0f8', shade: '#3aa6d0' },
  { label: 'MANAGER', body: '#e6f53f', light: '#f4fb96', shade: '#c3d128' },
  { label: 'GOAL', body: '#47e0a0', light: '#8ff0c6', shade: '#2fbf83' },
  { label: 'SAVE', body: '#ffffff', light: '#ffffff', shade: '#d9d6e6' },
]

interface PixelTrophiesProps {
  caption?: string
}

function PixelTrophies({ caption = 'PL 이주의 선수 확인하기' }: PixelTrophiesProps) {
  return (
    <a
      aria-label={`${caption} (프리미어리그 공식 페이지, 새 탭)`}
      className="pixel-trophies"
      href={PL_AWARDS_URL}
      rel="noopener noreferrer"
      target="_blank"
    >
      <span className="pixel-trophies-row">
        {TROPHIES.map((trophy) => (
          <span className="pixel-trophy" key={trophy.label}>
            <svg
              aria-hidden="true"
              shapeRendering="crispEdges"
              viewBox="0 0 12 26"
            >
              <PixelArt
                palette={{
                  B: trophy.body,
                  L: trophy.light,
                  D: trophy.shade,
                  P: '#3d0f6e',
                  Q: '#2a0950',
                  S: '#3d0f6e',
                }}
                pixel={1}
                rows={TROPHY}
              />
            </svg>
            <small>{trophy.label}</small>
          </span>
        ))}
      </span>
      <span className="pixel-trophies-caption">{caption} ↗</span>
    </a>
  )
}

export default PixelTrophies
