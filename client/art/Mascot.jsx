// "Soru": the 2k4n mascot, a speech-bubble creature that asks the six questions.
const INK = '#1E1033'
const SW = 6

const BODY =
  'M80 34H122C152 34 172 56 172 86V90C172 120 152 140 122 140H96L58 168L66 140H80C50 140 28 120 28 90V86C28 56 50 34 80 34Z'

function Eye({ x, y, r, look = [0, 0] }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={r} ry={r * 1.15} fill="#fff" stroke={INK} strokeWidth={SW * 0.8} />
      <circle cx={x + look[0]} cy={y + look[1]} r={r * 0.5} fill={INK} />
      <circle cx={x + look[0] + r * 0.22} cy={y + look[1] - r * 0.22} r={r * 0.18} fill="#fff" />
    </g>
  )
}

function Sparkle({ x, y, s = 1, fill = '#FFF8E7' }) {
  return (
    <path
      className="mascot-sparkle"
      d={`M${x} ${y - 12 * s}Q${x + 2 * s} ${y - 2 * s} ${x + 12 * s} ${y}Q${x + 2 * s} ${y + 2 * s} ${x} ${y + 12 * s}Q${x - 2 * s} ${y + 2 * s} ${x - 12 * s} ${y}Q${x - 2 * s} ${y - 2 * s} ${x} ${y - 12 * s}Z`}
      fill={fill}
      stroke={INK}
      strokeWidth={4}
      strokeLinejoin="round"
    />
  )
}

export function Mascot({ mood = 'happy', size = 160, className = '' }) {
  const line = { stroke: INK, strokeWidth: SW, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }
  const hand = { fill: '#FFD23F', stroke: INK, strokeWidth: SW * 0.8 }

  let arms
  let eyes
  let mouth
  let extra = null

  if (mood === 'wait') {
    arms = (
      <>
        <path d="M30 98Q14 108 18 124" {...line} />
        <circle cx={18} cy={127} r={8} {...hand} />
        <path d="M170 98Q186 108 182 124" {...line} />
        <circle cx={182} cy={127} r={8} {...hand} />
      </>
    )
    eyes = (
      <>
        <Eye x={80} y={80} r={14} look={[5, -6]} />
        <Eye x={120} y={80} r={14} look={[5, -6]} />
      </>
    )
    mouth = <ellipse cx={104} cy={114} rx={7} ry={6} fill="#7A1F3D" stroke={INK} strokeWidth={SW * 0.8} />
    extra = (
      <g className="mascot-dots" fill={INK}>
        <circle cx={150} cy={22} r={5} />
        <circle cx={166} cy={14} r={6} />
        <circle cx={184} cy={6} r={7} />
      </g>
    )
  } else if (mood === 'wow') {
    arms = (
      <>
        <path d="M30 92Q10 80 8 60" {...line} />
        <circle cx={8} cy={56} r={9} {...hand} />
        <path d="M170 92Q190 80 192 60" {...line} />
        <circle cx={192} cy={56} r={9} {...hand} />
      </>
    )
    eyes = (
      <>
        <Eye x={78} y={78} r={17} />
        <Eye x={122} y={78} r={17} />
      </>
    )
    mouth = <ellipse cx={100} cy={118} rx={12} ry={11} fill="#7A1F3D" stroke={INK} strokeWidth={SW * 0.8} />
    extra = (
      <>
        <Sparkle x={24} y={26} s={0.9} fill="#FFD23F" />
        <Sparkle x={178} y={24} s={0.7} />
      </>
    )
  } else {
    arms = (
      <>
        <path d="M30 96Q12 86 14 64" {...line} />
        <circle cx={14} cy={60} r={9} {...hand} />
        <path d="M170 104Q188 110 192 124" {...line} />
        <circle cx={192} cy={127} r={9} {...hand} />
      </>
    )
    eyes = (
      <>
        <Eye x={80} y={80} r={14} look={[2, 2]} />
        <Eye x={120} y={80} r={14} look={[2, 2]} />
      </>
    )
    mouth = (
      <g>
        <path d="M82 106Q100 128 118 106Z" fill="#7A1F3D" stroke={INK} strokeWidth={SW * 0.8} strokeLinejoin="round" />
        <path d="M92 116Q100 110 108 116Q104 121 100 121Q96 121 92 116Z" fill="#FF5C8A" />
      </g>
    )
  }

  return (
    <svg
      viewBox="0 0 200 190"
      width={size}
      height={(size * 190) / 200}
      className={`mascot mascot-${mood} ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="mascot-shadow" cx={100} cy={180} rx={56} ry={7} fill={INK} opacity="0.25" />
      <g className="mascot-body">
        {arms}
        <path d={BODY} fill="#FFD23F" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M50 70Q56 50 76 46" fill="none" stroke="#FFF3C4" strokeWidth={7} strokeLinecap="round" />
        <ellipse cx={58} cy={104} rx={9} ry={6} fill="#FF8A5C" opacity="0.45" />
        <ellipse cx={142} cy={104} rx={9} ry={6} fill="#FF8A5C" opacity="0.45" />
        {eyes}
        {mouth}
      </g>
      {extra}
    </svg>
  )
}

export default Mascot
