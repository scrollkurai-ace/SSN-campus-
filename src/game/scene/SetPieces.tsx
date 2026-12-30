import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { ConeGeometry, CylinderGeometry, type PointLight } from 'three'
import { ALUMNI_AVENUE_ANCHOR, ALUMNI_TREE_ANCHOR, CLOCK_TOWER_HUB, OAT_ANCHOR } from '../../data/ssnMapLayout'
import { nightFactor, uiChime } from '../../env'
import { Batch, BatchMesh, Props } from '../../kit'
import { playerPose, registerInteractable } from '../../player'
import { word } from '../../world/site/letters'
import type { P3 } from '../../types'
import { CLANS } from '../data/clans'
import { npcById } from '../data/npcs'
import { groundY } from '../data/places'
import { useGame } from '../../state/store'
import { useSave } from '../save'
import { openAlumniTree, openPlaque } from '../session'
import type { PlaqueId } from '../supabase'
import { BOTTLES, TABLE, TABLE_TOP } from './ballistics'

const GOLD = '#d99b26', BLUE = '#0b3d91', CREAM = '#f4f1ea', WOOD = '#8a5a34'
const SHADES = ['#ffcb70', '#ff9d5c', '#ffe29a']

const lantern = (b: Batch, [x, y, z]: P3, top: number, i: number) => {
  b.tube('paint', [x, top, z], [x, y + 0.13, z], 0.006, { color: '#33363a', seg: 3 })
  b.geometry('lampGlow', new CylinderGeometry(0.1, 0.07, 0.2, 8), [x, y, z], { color: SHADES[i % 3] })
}
const UV: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]
const pool = (b: Batch, x: number, y: number, z: number, rx: number, rz: number) =>
  b.quad('lampPool', [[x - rx, y, z + rz], [x + rx, y, z + rz], [x + rx, y, z - rz], [x - rx, y, z - rz]], { uv: UV })

/** Ring toss stall on the east lawn of Clock Tower Park (`[12, 0, 24]`). */
function stall(b: Batch) {
  b.at([TABLE[0], groundY(TABLE[0], TABLE[1]), TABLE[1]], 0, () => {
    b.box('fabric', [0, TABLE_TOP / 2, 0], [3, TABLE_TOP, 1.9], { color: BLUE, omit: 'y', collide: true })
    b.box('fabric', [0, TABLE_TOP + 0.004, 0], [3.04, 0.012, 1.94], { color: '#e8dfcc' })
    for (let i = 0; i < 12; i++) b.box('fabric', [-1.375 + i * 0.25, TABLE_TOP - 0.09, 0.975], [0.23, 0.18, 0.012], { color: i % 2 ? GOLD : CREAM })
    BOTTLES.forEach(([x, z], i) => {
      const color = ['#0b3d91', '#c97b1e', '#2b7a5e', '#9c3a5a'][i % 4], y = TABLE_TOP + 0.01
      b.geometry('gloss', new CylinderGeometry(0.052, 0.056, 0.17, 10), [x, y + 0.085, z], { color })
      b.geometry('gloss', new CylinderGeometry(0.02, 0.05, 0.06, 10), [x, y + 0.2, z], { color })
      b.geometry('gloss', new CylinderGeometry(0.018, 0.02, 0.07, 8), [x, y + 0.262, z], { color: CREAM })
    })
    for (const s of [-1, 1]) {
      b.tube('paint', [s * 1.75, 0, -1.05], [s * 1.75, 2.75, -1.05], 0.035, { color: WOOD, seg: 7 })
      b.collider([s * 1.75, 1.3, -1.05], [0.1, 2.6, 0.1])
    }
    b.tube('paint', [-1.9, 2.68, -1.05], [1.9, 2.68, -1.05], 0.028, { color: WOOD, seg: 7 })
    b.box('fabric', [0, 2.24, -1.05], [3.1, 0.66, 0.02], { color: GOLD })
    word(b, 'ring toss', [0, 2.13, -1.035], 0.34, { color: '#072863', depth: 0.02 })
    for (let i = 0; i < 5; i++) lantern(b, [-1.5 + i * 0.75, 1.72 + Math.abs(i - 2) * 0.06, -0.95], 2.66, i)
    pool(b, 0, TABLE_TOP + 0.016, 0, 2.6, 1.7)
    pool(b, 0, 0.035, 1.6, 5.4, 5)
    b.quad('lampPool', [[-2.2, 1.3, -1.03], [2.2, 1.3, -1.03], [2.2, 2.9, -1.03], [-2.2, 2.9, -1.03]], { uv: UV })
    b.box('paint', [0, 0.012, 3.75], [1.8, 0.012, 0.07], { color: CREAM, omit: 'y' })
  })
}

function houseFlags(b: Batch) {
  for (const c of CLANS) {
    const { p } = npcById(c.captain), x = p[0] + 0.35, z = p[2] - 0.55, gy = groundY(x, z)
    b.tube('paint', [x, gy, z], [x, gy + 2.7, z], 0.022, { color: WOOD, seg: 6 })
    b.collider([x, gy + 1.2, z], [0.08, 2.4, 0.08])
    b.box('fabric', [x + 0.34, gy + 2.36, z], [0.66, 0.44, 0.016], { color: c.color })
    b.box('fabric', [x + 0.34, gy + 2.36, z], [0.19, 0.19, 0.024], { color: CREAM, rot: [0, 0, Math.PI / 4] })
    b.geometry('paint', new ConeGeometry(0.04, 0.09, 6), [x, gy + 2.74, z], { color: GOLD })
  }
  const poles = CLANS.map((c) => npcById(c.captain).p).sort((a, z) => a[0] - z[0])
  for (let i = 0; i < poles.length - 1; i++) {
    const [a, c] = [poles[i], poles[i + 1]], ax = a[0] + 0.35, az = a[2] - 0.55, bx = c[0] + 0.35, bz = c[2] - 0.55
    const gy = groundY(ax, az)
    b.tube('paint', [ax, gy + 2.02, az], [bx, gy + 2.02, bz], 0.008, { color: '#33363a', seg: 3 })
    for (const k of [0.3, 0.7]) lantern(b, [ax + (bx - ax) * k, gy + 1.82, az + (bz - az) * k], gy + 2.02, i + k * 10)
  }
  pool(b, -14.6, groundY(-14.6, 29) + 0.035, 29, 5.2, 4.2)
}

export const plot = (slot: number): P3 => [70 + (slot % 6) * 3.2, 0.06, -33.5]
function garden(b: Batch) {
  for (let i = 0; i < 6; i++) {
    const [x, , z] = plot(i)
    b.geometry('paint', new CylinderGeometry(0.16, 0.25, 0.08, 9), [x, 0.06, z], { color: '#5b3f2a' })
    b.box('paint', [x, 0.17, z + 0.32], [0.03, 0.3, 0.03], { color: WOOD })
    b.box('paint', [x, 0.29, z + 0.32], [0.17, 0.1, 0.02], { color: CREAM })
  }
}

function crestBench(b: Batch) {
  const [x, z] = [74, 29.2], y = groundY(x, z)
  b.at([x, y, z], 0, () => {
    b.box('paint', [0, 0.4, 0], [1.3, 0.06, 0.6], { color: WOOD, collide: true })
    for (const s of [-1, 1]) b.box('paint', [s * 0.55, 0.19, 0], [0.06, 0.38, 0.5], { color: '#6d4527' })
    b.jali([-0.22, 0.81, -0.12], 0.72, 0.72, { rim: 0.05, depth: 0.05 })
    for (let i = 0; i < 3; i++) b.box('paint', [0.38 + (i % 2) * 0.05, 0.45 + i * 0.045, 0.06], [0.24, 0.04, 0.24], { rot: [0, i * 0.4, 0], color: '#dce4f0' })
  })
}

const PARK_LIGHT = { at: [CLOCK_TOWER_HUB.center[0], 4.2, CLOCK_TOWER_HUB.center[1] + 15.5], color: '#ffcb8c', power: 28 } as const
const STAGE_LIGHT = { at: [OAT_ANCHOR.center[0], 5.5, OAT_ANCHOR.center[1] + 4], color: '#ffd09c', power: 36 } as const
function LanternLight() {
  const light = useRef<PointLight>(null), high = useGame((s) => s.quality !== 'low'), spot = useRef<typeof PARK_LIGHT | typeof STAGE_LIGHT | null>(null)
  useFrame(() => {
    if (!light.current) { spot.current = null; return }
    const want = useSave.getState().fest && Math.hypot(playerPose.position.x - OAT_ANCHOR.center[0], playerPose.position.z - OAT_ANCHOR.center[1]) < 65 ? STAGE_LIGHT : PARK_LIGHT
    if (want !== spot.current) {
      light.current.position.set(want.at[0], want.at[1], want.at[2])
      light.current.color.set(want.color)
      spot.current = want
    }
    light.current.intensity = nightFactor.current * want.power
  })
  return high ? <pointLight ref={light} intensity={0} distance={32} decay={1.35} /> : null
}

/** Interactive campus props, Alumni Avenue plaques, and Alumni Memories Tree wired to live Supabase Guestbook. */
export function SetPieces() {
  const batch = useMemo(() => {
    const b = new Batch()
    stall(b)
    houseFlags(b)
    garden(b)
    crestBench(b)
    return b
  }, [])
  useEffect(() => {
    const offTree = registerInteractable({
      id: 'alumni-tree',
      position: [ALUMNI_TREE_ANCHOR.center[0], 1.2, ALUMNI_TREE_ANCHOR.center[1]],
      radius: 7.5,
      pull: 1.4,
      label: 'SSN Alumni Memories Tree — Share & Read',
      onInteract: () => {
        uiChime('tap')
        openAlumniTree()
      },
    })
    const offs = ALUMNI_AVENUE_ANCHOR.plaques.map((plaque) =>
      registerInteractable({
        id: `plaque:${plaque.id}`,
        position: [plaque.p[0], 1.1, plaque.p[2]],
        radius: 2.2,
        pull: 0.9,
        label: `Read ${plaque.year} plaque & guestbook`,
        onInteract: () => {
          uiChime('tap')
          openPlaque(plaque.id as PlaqueId)
        },
      }),
    )
    return () => { offTree(); offs.forEach((off) => off()) }
  }, [])
  const saplings = useSave((s) => s.saplings), hours = useSave((s) => Math.floor(s.clock))
  const plants = useMemo(() => saplings.map(({ slot, at }) => ({ p: plot(slot), r: slot * 1.7, s: 0.28 + 0.5 * Math.min(1, Math.max(0, hours - at) / 40) })), [saplings, hours])
  return (
    <>
      <BatchMesh batch={batch} />
      <LanternLight />
      {plants.length > 0 && <Props kind="sapling" items={plants} />}
    </>
  )
}
