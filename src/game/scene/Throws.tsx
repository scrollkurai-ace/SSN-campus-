import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry, SphereGeometry, TorusGeometry, Vector3, Euler, DynamicDrawUsage } from 'three'
import { uiChime } from '../../env'
import { suspendPlayerCamera, teleport } from '../../player'
import type { P3 } from '../../types'
import { endMini, patchMini } from '../director'
import { aim, useSession } from '../session'
import {
  BOTTLES, BOTTLE_TOP, HOOP, RING, RINGS, SHOT, SHOTS, SPOTS, TABLE, TABLE_TOP, catchBottle, chargeAt, launchSpeed, ringReach, shotReach, stepBall, type Ball,
} from './ballistics'

const G = 9.81, FAR_DOWN = -500
const eye = new Vector3(), look = new Vector3(), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), one = new Vector3(1, 1, 1), e = new Euler()
const REST = 0.45

function useHeldCamera(stand: P3, heading: number) {
  useEffect(() => {
    teleport(stand, heading)
    return suspendPlayerCamera()
  }, [])
}
const cheer = ['Swish!', 'Clean!', 'Nothing but net!', 'Do that again!']
const miss = ['So close.', 'Just short.', 'The breeze caught that one.', 'Next one drops.']
const pickLine = (list: readonly string[]) => list[Math.floor(Math.random() * list.length)]

/** Six rings, eight bottles in Clock Tower Park. */
function RingToss() {
  useHeldCamera([TABLE[0], 0, TABLE[1] + 5.6], 0)
  const s = useMemo(() => {
    const g = new TorusGeometry(0.105, 0.014, 8, 26).rotateX(Math.PI / 2), mat = new MeshStandardMaterial({ color: '#0b3d91', roughness: 0.45, emissive: '#1a5cc8', emissiveIntensity: 0.25 })
    const rings = new InstancedMesh(g, mat, RINGS + 1)
    rings.instanceMatrix.setUsage(DynamicDrawUsage)
    rings.frustumCulled = false
    const flat = new RingGeometry(0.095, 0.155, 32).rotateX(-Math.PI / 2), soft = new MeshBasicMaterial({ color: '#d99b26', transparent: true, opacity: 0.9, depthWrite: false })
    const ghost = new Mesh(flat, soft)
    ghost.renderOrder = 3
    const rest: P3[] = Array.from({ length: RINGS }, () => [0, FAR_DOWN, 0])
    return { rings, ghost, rest, taken: BOTTLES.map(() => false), held: 0, wait: 0, flying: false, t: 0, vy: 0, vx: 0, vz: 0, x: 0, y: 0, z: 0, settled: -1, n: 0, score: 0, mat, g, flat, soft }
  }, [])
  useEffect(() => () => { [s.g, s.mat, s.flat, s.soft].forEach((d) => d.dispose()); s.rings.dispose() }, [s])
  const phase = useSession((x) => x.mini?.phase)
  useEffect(() => {
    if (phase !== 'play') return
    s.taken.fill(false)
    s.rest.forEach((r) => { r[1] = FAR_DOWN })
    s.n = s.score = s.held = 0
    s.flying = false
    s.wait = 0.2
    aim.x = 0
  }, [phase, s])

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), playing = phase === 'play'
    eye.set(TABLE[0], 1.78, TABLE[1] + 4.55)
    look.set(TABLE[0] + aim.x * 0.35, 0.92, TABLE[1] - 0.1)
    camera.position.lerp(eye, 1 - Math.exp(-6 * dt))
    m.lookAt(camera.position, look, camera.up)
    camera.quaternion.slerp(q.setFromRotationMatrix(m), 1 - Math.exp(-9 * dt))

    s.wait = Math.max(0, s.wait - dt)
    const ready = playing && !s.flying && s.wait === 0 && s.n < RINGS
    if (ready && aim.charging) { s.held += dt; aim.power = chargeAt(s.held) } else if (ready && !aim.release) { s.held = 0; aim.power = 0 }
    const yaw = aim.x * RING.yaw, d = ringReach(aim.power)
    if (ready && aim.release && s.held > 0.03) {
      const v = launchSpeed(d, BOTTLE_TOP - RING.from[1], RING.angle)
      s.x = RING.from[0]; s.y = RING.from[1]; s.z = RING.from[2]
      s.vx = Math.sin(yaw) * v * Math.cos(RING.angle); s.vz = -Math.cos(yaw) * v * Math.cos(RING.angle); s.vy = v * Math.sin(RING.angle)
      s.flying = true
      s.settled = -1
      s.held = 0
      uiChime('tap')
    }
    if (!aim.charging) aim.release = false

    s.ghost.visible = ready
    if (ready) s.ghost.position.set(RING.from[0] + Math.sin(yaw) * d, Math.abs(RING.from[2] - Math.cos(yaw) * d - TABLE[1]) < 0.97 ? TABLE_TOP + 0.03 : 0.03, RING.from[2] - Math.cos(yaw) * d)

    if (s.flying) {
      const before = s.y
      s.vy -= G * dt
      s.x += s.settled < 0 ? s.vx * dt : 0
      s.z += s.settled < 0 ? s.vz * dt : 0
      s.y += s.vy * dt
      if (s.settled < 0 && before >= BOTTLE_TOP && s.y < BOTTLE_TOP) {
        const i = catchBottle(s.x, s.z, s.taken)
        if (i >= 0) { s.settled = i; s.taken[i] = true; s.x = TABLE[0] + BOTTLES[i][0]; s.z = TABLE[1] + BOTTLES[i][1]; s.vy = -1.2 }
      }
      const onTable = Math.abs(s.x - TABLE[0]) < 1.5 && Math.abs(s.z - TABLE[1]) < 0.95, floor = s.settled >= 0 ? TABLE_TOP + 0.1 : onTable ? TABLE_TOP + 0.03 : 0.02
      if (s.y <= floor) {
        const hit = s.settled >= 0, r = s.rest[s.n]
        r[0] = s.x; r[1] = floor; r[2] = s.z
        s.flying = false
        s.wait = REST
        s.n++
        if (hit) { s.score++; uiChime('collect') }
        patchMini({ score: s.score, left: RINGS - s.n, message: hit ? pickLine(cheer) : pickLine(miss) })
        if (s.n === RINGS) endMini(s.score, RINGS)
      }
    }
    for (let i = 0; i < RINGS; i++) s.rings.setMatrixAt(i, m.makeTranslation(...s.rest[i]))
    if (s.flying) m.compose(p.set(s.x, s.y, s.z), q.setFromEuler(e.set(-0.25, 0, 0)), one)
    else m.compose(p.set(TABLE[0] + 0.32 + aim.x * 0.2, ready ? 1.36 - aim.power * 0.05 : FAR_DOWN, TABLE[1] + 3.72 + aim.power * 0.2), q.setFromEuler(e.set(-0.45, 0, 0.1)), one)
    s.rings.setMatrixAt(RINGS, m)
    s.rings.instanceMatrix.needsUpdate = true
  })
  return <><primitive object={s.rings} dispose={null} /><primitive object={s.ghost} dispose={null} /></>
}

/** Eight north-facing free throws on SSN Basketball Court #1. */
function Hoops() {
  useHeldCamera([SPOTS[3][0], 0, SPOTS[3][1] + 6], 0)
  const s = useMemo(() => {
    const g = new SphereGeometry(0.12, 20, 14), mat = new MeshStandardMaterial({ color: '#d2691e', roughness: 0.75 }), ball = new Mesh(g, mat)
    ball.castShadow = true
    const b: Ball = { p: [0, FAR_DOWN, 0], v: [0, 0, 0], rim: false, board: false, scored: false, done: true, t: 0 }
    return { g, mat, ball, b, held: 0, wait: 0, flying: false, n: 0, score: 0, told: false }
  }, [])
  useEffect(() => () => { s.g.dispose(); s.mat.dispose() }, [s])
  const phase = useSession((x) => x.mini?.phase)
  const offLine = () => { aim.x = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.45) }
  useEffect(() => {
    if (phase !== 'play') return
    s.n = s.score = s.held = 0
    s.flying = false
    s.wait = 0.2
    offLine()
  }, [phase, s])

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), spot = SPOTS[Math.min(s.n, SHOTS - 1)], dx = HOOP[0] - spot[0], dz = HOOP[2] - spot[1]
    const perfect = Math.hypot(dx, dz), yaw = Math.atan2(dx, -dz) + aim.x * SHOT.yaw, ux = Math.sin(yaw), uz = -Math.cos(yaw)
    eye.set(spot[0] - ux * 1.75, 2.15, spot[1] - uz * 1.75)
    look.set(spot[0] + ux * perfect, 2.75, spot[1] + uz * perfect)
    if (!s.flying) camera.position.lerp(eye, 1 - Math.exp(-7 * dt))
    m.lookAt(camera.position, look, camera.up)
    if (!s.flying) camera.quaternion.slerp(q.setFromRotationMatrix(m), 1 - Math.exp(-14 * dt))

    s.wait = Math.max(0, s.wait - dt)
    const ready = phase === 'play' && !s.flying && s.wait === 0 && s.n < SHOTS
    if (ready && aim.charging) { s.held += dt; aim.power = chargeAt(s.held) } else if (ready && !aim.release) { s.held = 0; aim.power = 0 }
    if (ready && aim.release && s.held > 0.03) {
      const v = launchSpeed(shotReach(perfect, aim.power), HOOP[1] - SHOT.height, SHOT.angle), flat = v * Math.cos(SHOT.angle)
      s.b = { p: [spot[0], SHOT.height, spot[1]], v: [ux * flat, v * Math.sin(SHOT.angle), uz * flat], rim: false, board: false, scored: false, done: false, t: 0 }
      s.flying = true
      s.told = false
      s.held = 0
      uiChime('tap')
    }
    if (!aim.charging) aim.release = false
    if (s.flying) {
      for (let k = 0; k < 4; k++) stepBall(s.b, dt / 4)
      if (s.b.scored && !s.told) { s.told = true; s.score++; uiChime('collect'); patchMini({ score: s.score, message: s.b.board ? 'Off the glass!' : pickLine(cheer) }) }
      if (s.b.done || (s.b.scored && s.b.t > 1.9)) {
        s.flying = false
        s.wait = 0.25
        s.n++
        patchMini({ left: SHOTS - s.n, ...(s.b.scored ? {} : { message: s.b.rim ? 'Off the rim.' : pickLine(miss) }) })
        if (s.n === SHOTS) endMini(s.score, SHOTS)
        else offLine()
      }
      s.ball.position.fromArray(s.b.p)
    } else s.ball.position.set(spot[0] + ux * 0.1, ready ? SHOT.height - 0.22 - aim.power * 0.1 : FAR_DOWN, spot[1] + uz * 0.1)
  })
  return <primitive object={s.ball} dispose={null} />
}

export function Throws() {
  const id = useSession((s) => s.mini?.id)
  return id === 'ring' ? <RingToss /> : id === 'hoops' ? <Hoops /> : null
}
