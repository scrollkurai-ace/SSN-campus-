import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Euler, ExtrudeGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, OctahedronGeometry, Path,
  Quaternion, RingGeometry, Shape, ShapeGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { playerPose, prefersReducedMotion } from '../../player'
import { useGame } from '../../state/store'
import { COLLECTIBLES } from '../data/collectibles'
import { NPCS } from '../data/npcs'
import { TOKENS } from '../data/tokens'
import { QUESTS } from '../data/quests'
import { pick, takeToken } from '../director'
import { currentStep } from '../rules'
import { useSave } from '../save'
import { guide, useSession } from '../session'

const paint = (g: BufferGeometry, hex: string) => {
  const c = new Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  g.setAttribute('color', new BufferAttribute(a, 3))
  g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
const join = (parts: BufferGeometry[]) => {
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return g
}

/** Flaky canteen veg puff on a crisp paper napkin. */
function vegPuff() {
  const puff = new BoxGeometry(0.24, 0.1, 0.18).translate(0, 0.06, 0)
  const top = new BoxGeometry(0.22, 0.04, 0.16).translate(0, 0.125, 0)
  const paper = new BoxGeometry(0.3, 0.01, 0.24).translate(0, 0.005, 0)
  return join([paint(paper, '#f4f1ea'), paint(puff, '#c8872c'), paint(top, '#e5aa3e')]).scale(1.4, 1.4, 1.4)
}
/** Steel-and-brass filter coffee tumbler with frothy top. */
function filterCoffee() {
  const v = (x: number, y: number) => new Vector2(x, y)
  const cup = new LatheGeometry([v(0, 0), v(0.055, 0), v(0.062, 0.025), v(0.072, 0.13), v(0.08, 0.15), v(0.066, 0.15), v(0.064, 0.125)], 14)
  const foam = new CylinderGeometry(0.065, 0.065, 0.01, 14).translate(0, 0.132, 0)
  const saucer = new CylinderGeometry(0.095, 0.072, 0.035, 14).translate(0, 0.018, 0)
  return join([paint(saucer, '#c99b3b'), paint(cup, '#d6dde4'), paint(foam, '#efe4cf')]).scale(1.7, 1.7, 1.7)
}
/** SSN royal-blue and gold carved crest tile indoors. */
function crestTile() {
  const s = 0.15, square = new Shape([new Vector2(-s, -s), new Vector2(s, -s), new Vector2(s, s), new Vector2(-s, s)])
  const star = new Path(Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.076 : 0.122
    return new Vector2(Math.cos(a) * r, Math.sin(a) * r)
  }))
  square.holes.push(star)
  const body = new ExtrudeGeometry(square, { depth: 0.04, bevelEnabled: false }).translate(0, 0, -0.02)
  const middle = new OctahedronGeometry(0.052).scale(1, 1, 0.5)
  return join([paint(body, '#0b3d91'), paint(middle, '#d99b26')]).translate(0, 0.3, 0)
}
const coin = () => join([paint(new CylinderGeometry(0.2, 0.2, 0.05, 28), '#ffffff'), paint(new CylinderGeometry(0.15, 0.15, 0.064, 8), '#fff3d6')]).rotateX(Math.PI / 2)
const board = () => join([
  paint(new BoxGeometry(0.2, 0.26, 0.03), '#0b3d91'), paint(new BoxGeometry(0.036, 0.11, 0.036), '#f4f1ea').translate(0, 0.035, 0), paint(new BoxGeometry(0.036, 0.036, 0.036), '#d99b26').translate(0, -0.065, 0),
])
function ground() {
  const ring = new RingGeometry(0.5, 0.6, 40).rotateX(-Math.PI / 2), dots = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2, d = new Shape([new Vector2(0, -0.1), new Vector2(0.07, 0), new Vector2(0, 0.1), new Vector2(-0.07, 0)])
    return paint(new ShapeGeometry(d).rotateX(-Math.PI / 2).rotateY(-a).translate(Math.cos(a) * 1, 0, Math.sin(a) * 1), '#0b3d91')
  })
  return join([paint(ring, '#0b3d91'), ...dots])
}
function pointer() {
  const s = new Shape([new Vector2(0, -0.34), new Vector2(0.27, -0.02), new Vector2(0.12, -0.02), new Vector2(0.12, 0.3), new Vector2(-0.12, 0.3), new Vector2(-0.12, -0.02), new Vector2(-0.27, -0.02)])
  const blue = new ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03)
  const back = new ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false }).translate(0, 0, -0.0225).scale(1.18, 1.14, 1)
  return join([paint(blue, '#0b3d91'), paint(back, '#f4f1ea')])
}

function make() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.65, emissive: '#ffffff', emissiveIntensity: 0.16 })
  material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;') }
  const mesh = (g: BufferGeometry, n: number, name: string) => {
    const m = new InstancedMesh(g, material, n)
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.frustumCulled = false
    m.count = 0
    m.name = name
    return m
  }
  const puffs = COLLECTIBLES.filter((c) => c.kind === 'puff')
  const chais = COLLECTIBLES.filter((c) => c.kind === 'chai')
  const tiles = COLLECTIBLES.filter((c) => c.kind === 'tile')
  const all = {
    puff: mesh(vegPuff(), puffs.length, 'puffs'),
    chai: mesh(filterCoffee(), chais.length, 'filter coffees'),
    tile: mesh(crestTile(), tiles.length, 'crest tiles'),
    coin: mesh(coin(), TOKENS.length, 'tokens'),
    sign: mesh(board(), NPCS.length, 'signs'),
    ring: mesh(ground(), 1, 'marker ring'),
    arrow: mesh(pointer(), 1, 'marker'),
  }
  TOKENS.forEach((t, i) => all.coin.setColorAt(i, new Color(t.color)))
  const dispose = () => { Object.values(all).forEach((m) => { m.geometry.dispose(); m.dispose() }); material.dispose() }
  return { ...all, puffs, chais, tiles, dispose }
}
const SEE = 55, TAKE = 1.15
const p = new Vector3(), q = new Quaternion(), s = new Vector3(), m = new Matrix4(), e = new Euler()
const place = (mesh: InstancedMesh, x: number, y: number, z: number, turn: number, size = 1) => {
  m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, turn, 0)), s.setScalar(size))
  mesh.setMatrixAt(mesh.count++, m)
}

/** Floating collectibles (puffs, filter coffees, crest tiles), SSN pillar tokens, quest icons, and step marker. */
export function Finds() {
  const set = useMemo(make, [])
  useEffect(() => set.dispose, [set])
  const progress = useGame((g) => g.questStep)
  const wanted = useMemo(() => {
    const ids = new Set<string>()
    for (const quest of QUESTS) {
      if (quest.giver && progress[quest.id] === undefined) ids.add(quest.giver)
      const spot = currentStep(quest, progress)?.spot
      if (spot?.startsWith('npc:')) ids.add(spot.slice(4))
    }
    return NPCS.filter((n) => ids.has(n.id))
  }, [progress])
  const clock = useRef({ t: 0, x: 0, y: 0, z: 0 })

  useFrame((state, dt) => {
    const { x, y, z } = playerPose.position, l = clock.current, calm = prefersReducedMotion(), got = useGame.getState().collected, tokens = useSave.getState().tokens
    const { panel, tour, mini } = useSession.getState(), playing = panel === null && tour === null && playerPose.ready
    l.t += dt
    const spin = calm ? 0.4 : l.t * 1.1, bob = calm ? 0 : Math.sin(l.t * 2.1) * 0.05
    for (const [mesh, list] of [[set.puff, set.puffs], [set.chai, set.chais], [set.tile, set.tiles]] as const) {
      mesh.count = 0
      for (const c of list) {
        const d = Math.hypot(c.p[0] - x, c.p[2] - z), dy = Math.abs(c.p[1] - y)
        if (d > SEE || dy > 9 || got.includes(c.id)) continue
        if (playing && d < TAKE && dy < 1.6) { pick(c.id); continue }
        place(mesh, c.p[0], c.p[1] + 0.32 + bob, c.p[2], spin + c.p[0])
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.visible = mesh.count > 0
    }
    set.coin.count = 0
    for (const t of TOKENS) {
      const d = Math.hypot(t.p[0] - x, t.p[2] - z), dy = Math.abs(t.p[1] - y), here = d < SEE && dy < 9 && !tokens.includes(t.id)
      if (here && playing && d < 1.4 && dy < 1.6) takeToken(t.id, `${t.name} (${t.sub})`, t.meaning)
      place(set.coin, t.p[0], here ? t.p[1] + 1 + bob : -999, t.p[2], spin)
    }
    set.coin.instanceMatrix.needsUpdate = true

    const cam = state.camera.position
    set.sign.count = 0
    for (const n of wanted) {
      const d = Math.hypot(n.p[0] - cam.x, n.p[2] - cam.z)
      if (d > 48 || d < 1.2 || Math.abs(n.p[1] - y) > 5) continue
      place(set.sign, n.p[0], n.p[1] + 2.08 * (n.look.tall ?? 1) + (n.clip === 'ground' ? -0.75 : 0) + bob * 0.6, n.p[2], Math.atan2(cam.x - n.p[0], cam.z - n.p[2]), 0.85 + d * 0.012)
    }
    set.sign.instanceMatrix.needsUpdate = true
    set.sign.visible = set.sign.count > 0

    set.ring.count = set.arrow.count = 0
    if (guide.active && !mini) {
      const far = Math.hypot(guide.x - l.x, guide.z - l.z) > 30 || Math.abs(guide.y - l.y) > 2, k = far ? 1 : 1 - Math.exp(-8 * dt)
      l.x += (guide.x - l.x) * k; l.y += (guide.y - l.y) * k; l.z += (guide.z - l.z) * k
      const away = Math.hypot(l.x - cam.x, l.z - cam.z)
      place(set.ring, l.x, l.y + 0.035, l.z, spin * 0.35, 1 + (calm ? 0 : Math.sin(l.t * 2.6) * 0.05))
      if (guide.distance > 2.4) place(set.arrow, l.x, l.y + 2.75 + bob * 2 + away * 0.016, l.z, Math.atan2(cam.x - l.x, cam.z - l.z), Math.min(3.4, 0.8 + away * 0.026))
      set.ring.instanceMatrix.needsUpdate = set.arrow.instanceMatrix.needsUpdate = true
    }
    set.ring.visible = set.arrow.visible = guide.active && !mini
  })
  return <>{[set.puff, set.chai, set.tile, set.coin, set.sign, set.ring, set.arrow].map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}</>
}
