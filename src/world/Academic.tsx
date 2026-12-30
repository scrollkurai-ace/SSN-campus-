import { useMemo } from 'react'
import { Batch, BatchMesh, Door, Signboard, useKitClock } from '../kit'
import {
  BIOMED_BLOCK,
  CENTRAL_LIBRARY,
  CHEM_BLOCK,
  CIVIL_BLOCK,
  CSE_BLOCK,
  ECE_BLOCK,
  FRESHERS_BLOCK,
  IFOUND,
  IT_BLOCK,
  MAIN_AUDITORIUM,
  MECH_BLOCK,
  ME_DEPT_BLOCK,
  MINI_AUDITORIUM,
  PHYSICS_CHEM_LAB,
  SACE_BLOCK,
  SNU_BLOCK,
  SOM_BLOCK,
  type Building,
  type Side,
} from './buildings'
import { CREAM, GOLD, SSN_BLUE, SSN_DEEP, TERRACOTTA, buildShell, signMount, type ShellStyle } from './ssnShell'

interface Entry {
  b: Building
  style: ShellStyle
  sign: { lines: string[]; side: Side; width: number; height: number; y: number; bg: string }
}

const ACADEMIC: Entry[] = [
  { b: SACE_BLOCK, style: { accentColor: '#1b4f8c', trimColor: GOLD, fins: true }, sign: { lines: ['SACE', 'School Of Advanced Career Education'], side: 's', width: 8.6, height: 1.6, y: 7.2, bg: '#1b4f8c' } },
  { b: IFOUND, style: { wallColor: '#eceff5', accentColor: '#0f4c81', trimColor: '#3db2ff', fins: true }, sign: { lines: ['iFOUND INCUBATION', 'SSN Startups & Mentors'], side: 's', width: 8.2, height: 1.6, y: 7.0, bg: '#0c355c' } },
  { b: MAIN_AUDITORIUM, style: { wallColor: CREAM, accentColor: TERRACOTTA, trimColor: GOLD, fins: false, hipCap: true }, sign: { lines: ['MAIN AUDITORIUM', 'Convocations · Instincts · Farewell'], side: 'e', width: 9.2, height: 1.8, y: 10.2, bg: SSN_BLUE } },
  { b: SOM_BLOCK, style: { wallColor: '#f5f0e6', accentColor: '#1d4d82', trimColor: GOLD, fins: true, hipCap: true }, sign: { lines: ['SCHOOL OF MANAGEMENT', 'SoM · SSN'], side: 's', width: 9.4, height: 1.8, y: 9.8, bg: '#1d4d82' } },
  { b: CENTRAL_LIBRARY, style: { wallColor: '#f6f1e6', accentColor: SSN_BLUE, trimColor: GOLD, fins: true, hipCap: true }, sign: { lines: ['CENTRAL LIBRARY', 'Quiet Stacks · Between CDC & ECE'], side: 's', width: 9.2, height: 1.8, y: 9.4, bg: SSN_DEEP } },
  { b: CSE_BLOCK, style: { accentColor: SSN_BLUE, trimColor: GOLD, fins: true }, sign: { lines: ['CSE DEPARTMENT', 'Computer Science · Next to IT'], side: 's', width: 8.8, height: 1.7, y: 7.4, bg: SSN_BLUE } },
  { b: IT_BLOCK, style: { accentColor: '#154b8a', trimColor: GOLD, fins: true }, sign: { lines: ['IT DEPARTMENT', 'Information Technology · Next to CSE'], side: 's', width: 9.0, height: 1.7, y: 7.4, bg: '#154b8a' } },
  { b: MECH_BLOCK, style: { accentColor: TERRACOTTA, trimColor: GOLD, fins: true }, sign: { lines: ['MECHANICAL', 'Workshops · Mech Grounds'], side: 's', width: 8.0, height: 1.6, y: 7.2, bg: TERRACOTTA } },
  { b: ME_DEPT_BLOCK, style: { accentColor: '#8d4c3e', trimColor: GOLD, fins: true }, sign: { lines: ['M.E DEPARTMENT', 'Postgraduate Engineering'], side: 's', width: 7.6, height: 1.6, y: 9.2, bg: '#733b30' } },
  { b: ECE_BLOCK, style: { accentColor: SSN_BLUE, trimColor: GOLD, fins: true }, sign: { lines: ['ECE DEPARTMENT', 'Electronics & Communication'], side: 'w', width: 9.2, height: 1.8, y: 9.6, bg: SSN_BLUE } },
  { b: CIVIL_BLOCK, style: { accentColor: '#1d4d82', trimColor: GOLD, fins: true }, sign: { lines: ['CIVIL & EEE DEPT', 'Civil · Electrical · Research Centre'], side: 'n', width: 10.6, height: 1.9, y: 11.2, bg: '#1d4d82' } },
  { b: CHEM_BLOCK, style: { accentColor: '#1f5a75', trimColor: GOLD, fins: true }, sign: { lines: ['CHEMICAL ENGG', 'Process & Labs'], side: 'n', width: 8.6, height: 1.7, y: 9.8, bg: '#184b63' } },
  { b: BIOMED_BLOCK, style: { accentColor: '#256b6e', trimColor: GOLD, fins: true }, sign: { lines: ['BIO MEDICAL SSN', 'Medical Systems & Bio Labs'], side: 'e', width: 8.4, height: 1.7, y: 9.2, bg: '#1c5356' } },
  { b: FRESHERS_BLOCK, style: { accentColor: '#365880', trimColor: GOLD, fins: true }, sign: { lines: ["FRESHER'S BLOCK", 'First-Year Halls'], side: 's', width: 8.0, height: 1.6, y: 8.2, bg: '#284569' } },
  { b: MINI_AUDITORIUM, style: { wallColor: CREAM, accentColor: SSN_BLUE, trimColor: GOLD, fins: false }, sign: { lines: ['MINI AUDITORIUM', 'Seminars & Lakefront Talks'], side: 'e', width: 7.0, height: 1.5, y: 7.0, bg: SSN_DEEP } },
  { b: PHYSICS_CHEM_LAB, style: { accentColor: '#266678', trimColor: GOLD, fins: true }, sign: { lines: ['PHYSICS & CHEM LAB', 'Lakefront Science Block'], side: 'e', width: 8.2, height: 1.6, y: 7.0, bg: '#1e505e' } },
  { b: SNU_BLOCK, style: { wallColor: '#e8f1f5', accentColor: '#0f766e', trimColor: GOLD, fins: true, hipCap: true }, sign: { lines: ['SNU CHENNAI', 'Shiv Nadar University'], side: 'n', width: 9.4, height: 1.8, y: 11.4, bg: '#0f766e' } },
]

export default function Academic() {
  useKitClock()
  const { batch, doors } = useMemo(() => {
    const b = new Batch()
    const doors: { id: string; p: [number, number, number]; ry: number; width: number; height: number }[] = []
    for (const item of ACADEMIC) {
      const built = buildShell(item.b, b, item.style)
      for (const d of built.doors) {
        doors.push({ id: d.spec.id, p: d.spec.p, ry: d.ry, width: d.spec.width, height: d.spec.height })
      }
    }
    return { batch: b, doors }
  }, [])

  return (
    <>
      <BatchMesh batch={batch} />
      {doors.map((d) => (
        <Door key={d.id} p={d.p} ry={d.ry} width={d.width} height={d.height} motion="slide" look="glass" />
      ))}
      {ACADEMIC.map((item) => {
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
            subScale={0.42}
            glow={0.28}
          />
        )
      })}
      {/* Side & reverse wayfinding signs so IT (right next to CSE) and Civil & EEE read clearly from every road. */}
      {[
        { key: 'it-west', b: IT_BLOCK, side: 'w' as Side, y: 7.2, w: 8.0, h: 1.6, lines: ['IT DEPARTMENT', 'Next to CSE'], bg: '#154b8a' },
        { key: 'cse-east', b: CSE_BLOCK, side: 'e' as Side, y: 7.2, w: 8.0, h: 1.6, lines: ['CSE DEPARTMENT', 'Next to IT'], bg: SSN_BLUE },
        { key: 'library-north', b: CENTRAL_LIBRARY, side: 'n' as Side, y: 9.4, w: 9.0, h: 1.7, lines: ['CENTRAL LIBRARY', 'Quiet Stacks · Reading Halls'], bg: SSN_DEEP },
        { key: 'library-west', b: CENTRAL_LIBRARY, side: 'w' as Side, y: 9.4, w: 8.6, h: 1.7, lines: ['CENTRAL LIBRARY', 'From Fountain Garden'], bg: SSN_DEEP },
        { key: 'civil-eee-south', b: CIVIL_BLOCK, side: 's' as Side, y: 11.2, w: 10.6, h: 1.9, lines: ['CIVIL & EEE DEPT', 'Civil · Electrical · Research Centre'], bg: '#1d4d82' },
      ].map((s) => {
        const m = signMount(s.b, s.side, s.y)
        return (
          <Signboard
            key={s.key}
            position={m.position}
            rotation={m.rotation}
            width={s.w}
            height={s.h}
            lines={s.lines}
            color="#ffffff"
            background={s.bg}
            border
            subScale={0.42}
            glow={0.28}
          />
        )
      })}
    </>
  )
}
