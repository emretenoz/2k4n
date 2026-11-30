// Party-confetti backdrop: crisp vector shapes on the purple stage.
const SHAPES = [
  // [kind, x, y, size, rotation, tone]
  ['circle', 90, 120, 34, 0, 'deep'],
  ['plus', 1180, 90, 46, 15, 'deep'],
  ['squircle', 1060, 640, 70, 20, 'deep'],
  ['ring', 160, 660, 54, 0, 'deep'],
  ['tri', 620, 60, 40, -10, 'deep'],
  ['plus', 360, 760, 30, -20, 'sun'],
  ['circle', 1240, 420, 18, 0, 'sun'],
  ['ring', 610, 720, 22, 0, 'light'],
  ['squircle', 40, 400, 40, -12, 'light'],
  ['tri', 880, 760, 34, 30, 'light'],
  ['circle', 330, 180, 12, 0, 'sun'],
  ['plus', 260, 300, 22, 40, 'light'],
]

const TONES = {
  deep: { fill: '#4B1FA8', stroke: 'none', opacity: 0.55 },
  light: { fill: '#8A63EC', stroke: 'none', opacity: 0.55 },
  sun: { fill: '#FFD23F', stroke: '#1E1033', opacity: 0.9 },
}

function Shape({ kind, x, y, s, r, tone }) {
  const t = TONES[tone]
  const common = { fill: t.fill, stroke: t.stroke, strokeWidth: 3, opacity: t.opacity, strokeLinejoin: 'round' }
  const tr = `translate(${x} ${y}) rotate(${r})`
  switch (kind) {
    case 'circle':
      return <circle transform={tr} r={s} {...common} />
    case 'ring':
      return <circle transform={tr} r={s} {...common} fill="none" stroke={t.fill} strokeWidth={s * 0.35} />
    case 'squircle':
      return <rect transform={tr} x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.3} {...common} />
    case 'tri':
      return <path transform={tr} d={`M0 ${-s}L${s * 0.87} ${s / 2}L${-s * 0.87} ${s / 2}Z`} {...common} />
    case 'plus': {
      const a = s / 2
      const b = s / 6
      return (
        <path
          transform={tr}
          d={`M${-b} ${-a}H${b}V${-b}H${a}V${b}H${b}V${a}H${-b}V${b}H${-a}V${-b}H${-b}Z`}
          {...common}
        />
      )
    }
    default:
      return null
  }
}

export function Backdrop() {
  return (
    <svg className="backdrop" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {SHAPES.map(([kind, x, y, s, r, tone], i) => (
        <Shape key={i} kind={kind} x={x} y={y} s={s} r={r} tone={tone} />
      ))}
    </svg>
  )
}

export default Backdrop
