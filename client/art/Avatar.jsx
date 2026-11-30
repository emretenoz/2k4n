import { useId } from 'react'

// 12 original creatures, drawn from parts: body shape × color × eyes × mouth × topper.
const INK = '#1E1033'
const SW = 4.5 // outline width in the 100×100 viewBox

export const AVATAR_COUNT = 12

const CREATURES = [
  { name: 'Limon', body: 'blob', color: '#FFD23F', belly: '#FFE98A', eyes: 'two', mouth: 'smile', top: 'antenna' },
  { name: 'Pembiş', body: 'round', color: '#FF7AB6', belly: '#FFB3D6', eyes: 'one', mouth: 'open', top: 'horns' },
  { name: 'Nane', body: 'ghost', color: '#4FD1A5', belly: '#9BE8CC', eyes: 'two', mouth: 'tooth', top: 'none' },
  { name: 'Bulut', body: 'square', color: '#5BC0FF', belly: '#A9DFFF', eyes: 'three', mouth: 'grin', top: 'tuft' },
  { name: 'Turuncu', body: 'egg', color: '#FF9F43', belly: '#FFCB94', eyes: 'sleepy', mouth: 'smile', top: 'leaf' },
  { name: 'Leylak', body: 'bean', color: '#B794F6', belly: '#D9C6FB', eyes: 'two', mouth: 'tongue', top: 'ears' },
  { name: 'Fıstık', body: 'round', color: '#A8E063', belly: '#D3F2A9', eyes: 'big', mouth: 'o', top: 'antenna2' },
  { name: 'Mercan', body: 'square', color: '#FF6B6B', belly: '#FFB0B0', eyes: 'two', mouth: 'grin', top: 'bow' },
  { name: 'Deniz', body: 'blob', color: '#2EC4B6', belly: '#8FE3DA', eyes: 'one', mouth: 'smile', top: 'fin' },
  { name: 'Şeftali', body: 'bean', color: '#FFB38A', belly: '#FFD8C2', eyes: 'sleepy', mouth: 'tooth', top: 'horns' },
  { name: 'Gece', body: 'egg', color: '#6C8CFF', belly: '#B3C4FF', eyes: 'three', mouth: 'open', top: 'ears' },
  { name: 'Güneş', body: 'ghost', color: '#FFC83D', belly: '#FFE7A0', eyes: 'big', mouth: 'tongue', top: 'tuft' },
]

export const AVATAR_NAMES = CREATURES.map((c) => c.name)

// Each body: outline path + belly ellipse + eye line y + mouth y.
const BODIES = {
  blob: {
    d: 'M50 22C76 22 88 40 87 62C86 83 70 92 50 92C30 92 14 83 13 62C12 40 24 22 50 22Z',
    belly: [50, 74, 22, 13], eyeY: 50, mouthY: 66, topY: 23,
  },
  round: {
    d: 'M50 22A35 35 0 1 1 49.9 22Z',
    belly: [50, 76, 20, 12], eyeY: 50, mouthY: 66, topY: 23,
  },
  ghost: {
    d: 'M18 56C18 34 32 22 50 22C68 22 82 34 82 56L82 90L71 83L61 90L50 83L39 90L29 83L18 90Z',
    belly: [50, 74, 18, 10], eyeY: 50, mouthY: 66, topY: 23,
  },
  square: {
    d: 'M36 24H64C76 24 84 32 84 44V76C84 86 78 92 66 92H34C22 92 16 86 16 76V44C16 32 24 24 36 24Z',
    belly: [50, 77, 22, 11], eyeY: 50, mouthY: 67, topY: 25,
  },
  egg: {
    d: 'M50 20C66 20 78 40 82 60C86 82 70 92 50 92C30 92 14 82 18 60C22 40 34 20 50 20Z',
    belly: [50, 76, 20, 12], eyeY: 52, mouthY: 68, topY: 21,
  },
  bean: {
    d: 'M50 32C76 32 92 46 90 66C88 84 72 92 50 92C28 92 12 84 10 66C8 46 24 32 50 32Z',
    belly: [50, 79, 24, 10], eyeY: 56, mouthY: 70, topY: 33,
  },
}

function Eye({ x, y, r = 8 }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={INK} strokeWidth={SW * 0.8} />
      <circle cx={x + r * 0.15} cy={y + r * 0.15} r={r * 0.48} fill={INK} />
      <circle cx={x + r * 0.35} cy={y - r * 0.1} r={r * 0.17} fill="#fff" />
    </g>
  )
}

function Eyes({ kind, y }) {
  switch (kind) {
    case 'one':
      return <Eye x={50} y={y} r={12} />
    case 'three':
      return (
        <>
          <Eye x={34} y={y + 2} r={7} />
          <Eye x={50} y={y - 6} r={7.5} />
          <Eye x={66} y={y + 2} r={7} />
        </>
      )
    case 'big':
      return (
        <>
          <Eye x={37} y={y} r={10} />
          <Eye x={63} y={y} r={10} />
        </>
      )
    case 'sleepy':
      return (
        <g fill="none" stroke={INK} strokeWidth={SW} strokeLinecap="round">
          <path d={`M30 ${y}Q37 ${y + 6} 44 ${y}`} />
          <path d={`M56 ${y}Q63 ${y + 6} 70 ${y}`} />
        </g>
      )
    default:
      return (
        <>
          <Eye x={38} y={y} r={8} />
          <Eye x={62} y={y} r={8} />
        </>
      )
  }
}

function Mouth({ kind, y }) {
  const p = { stroke: INK, strokeWidth: SW, strokeLinecap: 'round', strokeLinejoin: 'round' }
  switch (kind) {
    case 'open':
      return <path d={`M41 ${y - 2}Q50 ${y - 1} 59 ${y - 2}Q57 ${y + 9} 50 ${y + 9}Q43 ${y + 9} 41 ${y - 2}Z`} fill="#7A1F3D" {...p} />
    case 'tooth':
      return (
        <g>
          <path d={`M39 ${y - 2}Q50 ${y + 8} 61 ${y - 2}`} fill="none" {...p} />
          <rect x={46} y={y + 0.5} width={8} height={6} rx={1.5} fill="#fff" stroke={INK} strokeWidth={SW * 0.6} />
        </g>
      )
    case 'grin':
      return <path d={`M37 ${y - 3}H63Q62 ${y + 9} 50 ${y + 9}Q38 ${y + 9} 37 ${y - 3}Z`} fill="#fff" {...p} />
    case 'o':
      return <ellipse cx={50} cy={y + 2} rx={5} ry={6} fill="#7A1F3D" {...p} />
    case 'tongue':
      return (
        <g>
          <path d={`M40 ${y - 2}Q50 ${y + 8} 60 ${y - 2}`} fill="none" {...p} />
          <path d={`M52 ${y + 3}Q53 ${y + 11} 58 ${y + 10}Q61 ${y + 6} 58 ${y + 1}`} fill="#FF5C8A" {...p} strokeWidth={SW * 0.7} />
        </g>
      )
    default:
      return <path d={`M40 ${y - 2}Q50 ${y + 8} 60 ${y - 2}`} fill="none" {...p} />
  }
}

function Topper({ kind, y, color }) {
  const p = { stroke: INK, strokeWidth: SW, strokeLinecap: 'round', strokeLinejoin: 'round' }
  switch (kind) {
    case 'antenna':
      return (
        <g>
          <path d={`M50 ${y + 2}V${y - 12}`} fill="none" {...p} />
          <circle cx={50} cy={y - 15} r={6} fill="#FF6B6B" {...p} />
        </g>
      )
    case 'antenna2':
      return (
        <g>
          <path d={`M40 ${y + 4}L32 ${y - 10}M60 ${y + 4}L68 ${y - 10}`} fill="none" {...p} />
          <circle cx={31} cy={y - 12} r={5} fill="#FFD23F" {...p} />
          <circle cx={69} cy={y - 12} r={5} fill="#FFD23F" {...p} />
        </g>
      )
    case 'horns':
      return (
        <g fill="#FFF8E7" {...p}>
          <path d={`M31 ${y + 12}L27 ${y - 8}L41 ${y + 6}Z`} />
          <path d={`M69 ${y + 12}L73 ${y - 8}L59 ${y + 6}Z`} />
        </g>
      )
    case 'tuft':
      return <path d={`M42 ${y + 2}Q40 ${y - 10} 48 ${y - 12}Q46 ${y - 4} 52 ${y - 2}Q54 ${y - 13} 62 ${y - 10}Q56 ${y - 4} 58 ${y + 3}`} fill={color} {...p} />
    case 'leaf':
      return (
        <g>
          <path d={`M50 ${y + 2}Q49 ${y - 6} 52 ${y - 10}`} fill="none" {...p} />
          <path d={`M52 ${y - 10}Q64 ${y - 20} 72 ${y - 10}Q62 ${y - 2} 52 ${y - 10}Z`} fill="#4FD1A5" {...p} />
        </g>
      )
    case 'ears':
      return (
        <g fill={color} {...p}>
          <path d={`M22 ${y + 22}Q14 ${y - 6} 34 ${y + 6}`} />
          <path d={`M78 ${y + 22}Q86 ${y - 6} 66 ${y + 6}`} />
        </g>
      )
    case 'bow':
      return (
        <g fill="#FFD23F" {...p}>
          <path d={`M50 ${y + 2}L36 ${y - 8}L36 ${y + 10}Z`} />
          <path d={`M50 ${y + 2}L64 ${y - 8}L64 ${y + 10}Z`} />
          <circle cx={50} cy={y + 2} r={4} />
        </g>
      )
    case 'fin':
      return <path d={`M38 ${y + 4}Q46 ${y - 16} 64 ${y - 10}Q58 ${y - 2} 62 ${y + 6}`} fill="#FFD23F" {...p} />
    default:
      return null
  }
}

export function Avatar({ id = 0, size = 64, title, className }) {
  const idx = Number.isInteger(id) && id >= 0 && id < AVATAR_COUNT ? id : 0
  const c = CREATURES[idx]
  const b = BODIES[c.body]
  const [bx, by, brx, bry] = b.belly
  const label = title ?? null
  const clipId = `av${useId().replace(/:/g, '')}`
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {/* ears/horns sit behind the body; antennae etc. are drawn on top */}
      {(c.top === 'ears' || c.top === 'horns') && <Topper kind={c.top} y={b.topY} color={c.color} />}
      <defs>
        <clipPath id={clipId}>
          <path d={b.d} />
        </clipPath>
      </defs>
      <path d={b.d} fill={c.color} />
      <g clipPath={`url(#${clipId})`}>
        <ellipse cx={bx} cy={by} rx={brx} ry={bry} fill={c.belly} />
        <ellipse cx={bx - 26} cy={b.eyeY + 14} rx={6} ry={4} fill="#FF5C8A" opacity="0.35" />
        <ellipse cx={bx + 26} cy={b.eyeY + 14} rx={6} ry={4} fill="#FF5C8A" opacity="0.35" />
      </g>
      <path d={b.d} fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      {c.top !== 'ears' && c.top !== 'horns' && <Topper kind={c.top} y={b.topY} color={c.color} />}
      <Eyes kind={c.eyes} y={b.eyeY} />
      <Mouth kind={c.mouth} y={b.mouthY} />
    </svg>
  )
}

export default Avatar
