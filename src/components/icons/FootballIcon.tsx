/** 하단 메뉴 가운데 버튼용 축구공 (이모지는 기기마다 하얗게 뭉개져서 SVG로 그려요) */
function FootballIcon() {
  return (
    <svg aria-hidden="true" height="30" viewBox="0 0 32 32" width="30">
      <circle cx="16" cy="16" fill="#fff" r="14.5" stroke="#1f3a12" strokeWidth="1.5" />
      <path d="M16 10.2l5.2 3.8-2 6.1h-6.4l-2-6.1z" fill="#1f3a12" />
      <path
        d="M16 10.2V4.6M21.2 14l5.4-1.8M19.2 20.1l3.3 4.6M12.8 20.1l-3.3 4.6M10.8 14l-5.4-1.8"
        fill="none"
        stroke="#1f3a12"
        strokeLinecap="round"
        strokeWidth="1.4"
      />
      <path d="M12 3.4l4 1.2 4-1.2" fill="#1f3a12" />
      <path d="M3.3 11.2l2.1 1 0.3-4" fill="#1f3a12" />
      <path d="M28.7 11.2l-2.1 1-0.3-4" fill="#1f3a12" />
      <path d="M7.4 26.4l2.1-1.7-3.8-1.6" fill="#1f3a12" />
      <path d="M24.6 26.4l-2.1-1.7 3.8-1.6" fill="#1f3a12" />
    </svg>
  )
}

export { FootballIcon }
