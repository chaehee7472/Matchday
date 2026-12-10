import type { ReactNode } from 'react'

export interface PixelArtProps {
  rows: string[]
  palette: Record<string, string>
  pixel: number
  offsetX?: number
  offsetY?: number
}

function PixelArt({
  rows,
  palette,
  pixel,
  offsetX = 0,
  offsetY = 0,
}: PixelArtProps) {
  const rects: ReactNode[] = []

  rows.forEach((row, rowIndex) => {
    let column = 0

    while (column < row.length) {
      const character = row[column]
      if (character === '.') {
        column += 1
        continue
      }

      let endColumn = column + 1
      while (row[endColumn] === character) endColumn += 1

      rects.push(
        <rect
          key={`${rowIndex}-${column}`}
          x={(offsetX + column) * pixel}
          y={(offsetY + rowIndex) * pixel}
          width={(endColumn - column) * pixel}
          height={pixel}
          fill={palette[character]}
        />,
      )
      column = endColumn
    }
  })

  return <g>{rects}</g>
}

export default PixelArt
