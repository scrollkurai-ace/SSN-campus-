import { useMemo } from 'react'
import { Batch, BatchMesh, Door, KitClock, Signboard } from '../kit'
import { Later } from './Later'
import { ASHWINS_BLOCK, BOYS_HOSTEL, GIRLS_HOSTEL, INDOOR_STADIUM, MAIN_CANTEEN, type Building, type Side } from './buildings'
import { CREAM, GOLD, SSN_BLUE, SSN_DEEP, TERRACOTTA, buildShell, signMount, type ShellStyle } from './ssnShell'

interface Entry {
  b: Building
  style: ShellStyle
  sign: { lines: string[]; side: Side; width: number; height: number; y: number; bg: string }
}

const LIVING: Entry[] = [
  { b: ASHWINS_BLOCK, style: { wallColor: '#f8f0e1', accentColor: '#c2410c', trimColor: GOLD, fins: false }, sign: { lines: ['ASHWINS STORE', 'Puffs · Snacks · Cool Drinks'], side: 'e', width: 6.4, height: 1.4, y: 4.1, bg: '#c2410c' } },
  { b: MAIN_CANTEEN, style: { wallColor: '#f5efe2', accentColor: TERRACOTTA, trimColor: GOLD, fins: false, hipCap: true }, sign: { lines: ['MAIN CANTEEN', 'Dosa · Egg Puff · Filter Coffee'], side: 'e', width: 7.4, height: 1.6, y: 6.2, bg: TERRACOTTA } },
  { b: BOYS_HOSTEL, style: { wallColor: CREAM, accentColor: '#b5543e', trimColor: GOLD, fins: true }, sign: { lines: ['GENTS HOSTEL', 'South-East Residential'], side: 'n', width: 8.2, height: 1.7, y: 10.6, bg: SSN_BLUE } },
  { b: GIRLS_HOSTEL, style: { wallColor: '#f4e9e4', accentColor: '#a24c58', trimColor: GOLD, fins: true }, sign: { lines: ['LADIES HOSTEL', 'North-West Courtyard'], side: 's', width: 8.4, height: 1.7, y: 8.6, bg: SSN_DEEP } },
  { b: INDOOR_STADIUM, style: { wallColor: '#edf1f6', accentColor: SSN_BLUE, trimColor: GOLD, fins: true, hipCap: true }, sign: { lines: ['SPORTS COMPLEX SSN', 'Indoor Courts · Fitness'], side: 's', width: 9.2, height: 1.8, y: 10.2, bg: SSN_BLUE } },
]

export default function Residential() {
  const { batch, doors } = useMemo(() => {
    const b = new Batch()
    const doors: { id: string; p: [number, number, number]; ry: number; width: number; height: number }[] = []
    for (const item of LIVING) {
      const built = buildShell(item.b, b, item.style)
      for (const d of built.doors) {
        doors.push({ id: d.spec.id, p: d.spec.p, ry: d.ry, width: d.spec.width, height: d.spec.height })
      }
    }
    return { batch: b, doors }
  }, [])

  return (
    <group name="residential">
      <KitClock />
      <Later>
        <BatchMesh batch={batch} />
        {doors.map((d) => (
          <Door key={d.id} p={d.p} ry={d.ry} width={d.width} height={d.height} motion="slide" look="glass" />
        ))}
        {LIVING.map((item) => {
          const m = signMount(item.b, item.sign.side, item.sign.y)
          return (
            <Signboard
              key={item.b.id}
              position={m.position}
              rotation={m.rotation}
              width={item.sign.width}
              height={item.sign.height}
              lines={item.sign.lines}
              color="#ffffff"
              background={item.sign.bg}
              border
              subScale={0.44}
              glow={0.28}
            />
          )
        })}
      </Later>
    </group>
  )
}
