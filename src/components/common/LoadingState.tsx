import { useId } from 'react'

interface LoadingStateProps {
  message?: string
}

function LoadingState({ message = '킥오프 준비 중이에요' }: LoadingStateProps) {
  const uid = useId().replace(/:/g, '')
  const clipId = `ball-clip-${uid}`

  return (
    <section
      aria-live="polite"
      className="common-state common-state--loading"
      role="status"
    >
      <svg
        aria-hidden="true"
        className="kickoff-illustration"
        height="96"
        shapeRendering="geometricPrecision"
        viewBox="0 0 240 96"
        width="240"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="20"
          y="66"
          width="200"
          height="14"
          rx="7"
          fill="#4C9A2A"
          stroke="#3E8424"
          strokeWidth="1.5"
        />
        <path
          d="M32 68v10m18-10v10m18-10v10m18-10v10m18-10v10m18-10v10m18-10v10m18-10v10m18-10v10m18-10v10"
          stroke="#5AA737"
          strokeWidth="2"
        />
        <path d="M120 67v12" stroke="#fff" strokeWidth="1.5" />
        <g transform="translate(120 51)">
          <g className="loading-ball-roll">
            <g>
              <defs>
                <clipPath id={clipId}>
                  <circle cx="0" cy="0" r="15" />
                </clipPath>
              </defs>
              <circle cx="0" cy="0" r="15" fill="#FFFFFF" />
              <g clipPath={`url(#${clipId})`} fill="#1F2A1A">
                <polygon points="0,-9.8 -4.9,-13.4 -3.1,-19.2 3.1,-19.2 4.9,-13.4" />
                <polygon points="9.3,-3.0 11.2,-8.8 17.3,-8.8 19.2,-3.0 14.3,0.6" />
                <polygon points="5.8,7.9 11.9,7.9 13.8,13.7 8.8,17.3 3.9,13.7" />
                <polygon points="-5.8,7.9 -3.9,13.7 -8.8,17.3 -13.8,13.7 -11.9,7.9" />
                <polygon points="-9.3,-3.0 -14.3,0.6 -19.2,-3.0 -17.3,-8.8 -11.2,-8.8" />
              </g>
              <polygon
                points="0,-5.2 4.9,-1.6 3.1,4.2 -3.1,4.2 -4.9,-1.6"
                fill="#1F2A1A"
              />
              <path
                d="M0 -5.2L0 -9.8M4.9 -1.6L9.3 -3.0M3.1 4.2L5.8 7.9M-3.1 4.2L-5.8 7.9M-4.9 -1.6L-9.3 -3.0"
                stroke="#1F2A1A"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />
              <circle
                cx="0"
                cy="0"
                r="15"
                fill="none"
                stroke="#1F2A1A"
                strokeWidth="2"
              />
            </g>
          </g>
        </g>
      </svg>
      <h2 className="common-state-title kickoff-title">
        {message}
        <span aria-hidden="true" className="kickoff-dots">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </h2>
      <p className="common-state-description">
        경기 정보를 불러오고 있어요
      </p>
    </section>
  )
}

export default LoadingState
