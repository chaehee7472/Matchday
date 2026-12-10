import { useId } from 'react'

export interface ErrorStateAction {
  label: string
  onClick: () => void
}

interface ErrorStateProps {
  title: string
  description: string
  onRetry?: () => void
  retryLabel?: string
  secondaryAction?: ErrorStateAction
}

function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = '다시 시도',
  secondaryAction,
}: ErrorStateProps) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <section
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      className="common-state common-state--error"
      role="alert"
    >
      <svg
        aria-hidden="true"
        className="var-illustration"
        fill="none"
        height="170"
        viewBox="0 0 200 170"
        width="200"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="20" y="6" width="160" height="110" rx="12" fill="#16233A" />
        <rect x="30" y="16" width="140" height="90" rx="6" fill="#22344F" />
        <g className="var-scan-line">
          <rect x="30" y="16" width="140" height="3" fill="#3B5274" />
        </g>
        <text
          x="100"
          y="60"
          fill="#fff"
          fontSize="28"
          fontWeight="700"
          letterSpacing="4"
          textAnchor="middle"
        >
          VAR
        </text>
        <rect x="62" y="74" width="76" height="20" rx="10" fill="#F2C94C" />
        <text
          x="100"
          y="88"
          fill="#16233A"
          fontSize="11"
          fontWeight="700"
          textAnchor="middle"
        >
          연결 끊김
        </text>
        <path
          d="M92 116v38m16-38v38m-30 2h44"
          stroke="#16233A"
          strokeLinecap="round"
          strokeWidth="6"
        />
      </svg>
      <h2 className="common-state-title" id={titleId}>
        {title}
      </h2>
      <p className="common-state-description" id={descriptionId}>
        {description}
      </p>
      {(onRetry || secondaryAction) && (
        <div className="common-state-actions">
          {onRetry && (
            <button
              className="common-state-button common-state-button--primary"
              onClick={onRetry}
              type="button"
            >
              {retryLabel}
            </button>
          )}
          {secondaryAction && (
            <button
              className="common-state-button common-state-button--text"
              onClick={secondaryAction.onClick}
              type="button"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export default ErrorState
