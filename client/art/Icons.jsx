// Small UI glyphs drawn in the same ink-outline language as the avatars.

function Svg({ size, children, className, viewBox = '0 0 24 24' }) {
  return (
    <svg
      viewBox={viewBox}
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

export function Crown({ size = 22, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M3.5 8.5 8 12l4-6.5 4 6.5 4.5-3.5-1.8 10.2H5.3Z" fill="#FFD23F" />
      <circle cx="12" cy="4.2" r="1.4" fill="#FFD23F" strokeWidth={1.8} />
    </Svg>
  )
}

export function Tray({ size = 28, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M3.5 13.5 6 5.5h12l2.5 8v5H3.5Z" fill="#FFF8E7" />
      <path d="M3.5 13.5H9l1 2.2h4l1-2.2h5.5" />
    </Svg>
  )
}

export function Close({ size = 20, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M6 6l12 12M18 6 6 18" strokeWidth={3} />
    </Svg>
  )
}

export function Flag({ size = 20, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M5.5 21V4" />
      <path d="M5.5 4.5h11l-2.2 4 2.2 4h-11" fill="#FFD23F" />
    </Svg>
  )
}

export function Boot({ size = 20, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M14 12h6.5M17.5 9l3 3-3 3" />
      <path d="M13 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h7" />
    </Svg>
  )
}

export function Block({ size = 20, className }) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="8" />
      <path d="M6.5 17.5 17.5 6.5" />
    </Svg>
  )
}

export function Check({ size = 20, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M4.5 12.5 9.5 17.5 19.5 6.5" strokeWidth={3.2} />
    </Svg>
  )
}

export function Pencil({ size = 20, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" fill="#FFD23F" />
      <path d="M13 7l4 4" />
    </Svg>
  )
}
