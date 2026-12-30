import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture, DynamicDrawUsage, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Sphere, Vector3,
} from 'three'
import { crowdDensity, env } from '../../env'
import { playerPose, prefersReducedMotion, registerInteractable, ride, usePlayerState } from '../../player'
import { useGame } from '../../state/store'
import type { Interactable } from '../../types'
import { talkTo, chatWith } from '../director'
import { shout, stunt } from '../gigs/live'
import { useSave } from '../save'
import { useSession } from '../session'
import { STRIDE, buildCast, loopSeconds, step, type Actor } from './actors'
import { CLIPS, CLIP_START, bakeClips } from './clips'
import { dodge, LEAP, LEAP_SECONDS } from './dodge'
import { buildFigures, crowdMaterial, palette } from './figure'
import { NAME_TAG_MAX, NAME_TAG_REACH, nameTags } from './nameTags'

/** Most people drawn at once, and how far away each kind of figure is used. */
const LIMIT = { low: 26, medium: 44, high: 64 } as const
const NEAR = 24, FAR = { low: 70, medium: 110, high: 150 } as const
const INDOOR_REACH = 42
const AWAY = -1e4
/** A leap out of the way: the jump, a while of shaking a fist, and the walk back. Seconds. */
const SHAKE_UNTIL = 2.1, BACK_AT = 3, CALM = 99, NEAR_MISS = 2.4
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
const aside = (t: number) => (t < LEAP_SECONDS ? ease(t / LEAP_SECONDS) : t < SHAKE_UNTIL ? 1 : 1 - ease((t - SHAKE_UNTIL) / (BACK_AT - SHAKE_UNTIL)))
const wrapTurn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

function blobTexture() {
  const c = document.createElement('canvas'), s = 64
  c.width = c.height = s
  const g = c.getContext('2d')!, k = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  k.addColorStop(0, 'rgba(0,0,0,.55)')
  k.addColorStop(0.45, 'rgba(0,0,0,.3)')
  k.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = k
  g.fillRect(0, 0, s, s)
  return new CanvasTexture(c)
}

function make() {
  const { actors, looks } = buildCast(), figures = buildFigures(), poses = bakeClips(), colors = palette(looks, figures.fixed)
  const material = crowdMaterial(poses, colors), max = LIMIT.high
  const mesh = (geometry: InstancedMesh['geometry']) => {
    const m = new InstancedMesh(geometry, material, max)
    const anim = new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute('aAnim', anim)
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.frustumCulled = false
    m.count = 0
    m.name = 'crowd'
    return { m, anim }
  }
  const blob = blobTexture()
  const shade = new MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadows = new InstancedMesh(flat, shade, max)
  shadows.instanceMatrix.setUsage(DynamicDrawUsage)
  shadows.frustumCulled = false
  shadows.count = 0
  shadows.renderOrder = 1
  const near = mesh(figures.near), far = mesh(figures.far)
  const dispose = () => {
    for (const d of [figures.near, figures.far, flat, blob, shade, material, poses, colors, near.m, far.m, shadows]) d.dispose()
  }
  return { actors, near, far, shadows, dispose, picked: new Array<Actor>(actors.length), away: new Float32Array(actors.length), leapt: new Float32Array(actors.length).fill(CALM), way: new Float32Array(actors.length * 2), missed: new Uint8Array(actors.length), index: new Map(actors.map((a, i) => [a, i])) }
}

const m = new Matrix4(), view = new Matrix4(), frustum = new Frustum(), ball = new Sphere(new Vector3(), 1.2), proj = new Vector3()

/** Everyone on campus in three draw calls: near figures, far figures and the soft shadow under their feet. */
export function Crowd() {
  const crowd = useMemo(make, [])
  useEffect(() => crowd.dispose, [crowd])
  const live = useRef({ sinceCheck: 9, hour: -99, fest: false, x: 1e9, z: 1e9, stranger: null as Actor | null, horn: 0, scare: 0 })

  // Named people can always be spoken to; passers-by share one prompt that follows the nearest.
  const stranger = useMemo<Interactable>(() => ({
    id: 'game:stranger', position: [0, AWAY, 0], radius: 1.7, label: 'Say hi',
    onInteract: () => {
      const a = live.current.stranger
      if (a) chatWith(a)
    },
  }), [])
  useEffect(() => {
    const off = crowd.actors.filter((a) => a.npc).map((a) => registerInteractable({
      id: `game:npc:${a.npc!.id}`, position: a.p, radius: a.npc!.radius ?? 2.1, pull: 1.8, label: `Talk to ${a.name}`, onInteract: () => talkTo(a.npc!.id),
    }))
    off.push(registerInteractable(stranger))
    return () => off.forEach((f) => f())
  }, [crowd, stranger])

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1), l = live.current, { x, y, z } = playerPose.position, { quality } = useGame.getState()
    const { actors, away, picked, near, far, shadows, leapt, way, missed, index } = crowd, calm = prefersReducedMotion()
    const talking = useSession.getState().talk?.actor ?? null
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const ex = camera.matrixWorld.elements[12], ey = camera.matrixWorld.elements[13], ez = camera.matrixWorld.elements[14]

    // Who should be around. Changes wait until nobody is looking, except after a jump in time or place.
    l.sinceCheck += dt
    const { fest } = useSave.getState(), party = fest && env.hour > 10 && env.hour < 23.5
    const jump = fest !== l.fest || Math.hypot(x - l.x, z - l.z) > 12 || Math.abs(env.hour - l.hour) > 0.35
    l.x = x; l.z = z; l.fest = fest
    if (jump || l.sinceCheck > 0.6) {
      if (jump || l.sinceCheck > 0.6) l.hour = env.hour
      l.sinceCheck = 0
      for (const a of actors) {
        const want = a.fest ? party : a.kind === null || crowdDensity(a.kind, env.hour) > a.threshold
        if (want === a.shown) continue
        ball.center.set(a.p[0], a.p[1] + 0.9, a.p[2])
        const d = Math.hypot(a.p[0] - ex, a.p[2] - ez)
        if (jump || d > 60 || (d > 6 && !frustum.intersectsSphere(ball))) a.shown = want
      }
    }

    if (ride.horn !== l.horn) l.scare = 0.7
    l.horn = ride.horn
    l.scare = Math.max(0, l.scare - dt)
    const risky = ride.active && ride.speed > 4

    let count = 0, best: Actor | null = null, least = 1.7, named = false
    const limit = LIMIT[quality], reach = FAR[quality]
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]
      if (!a.shown) continue
      const dx = x - a.p[0], dz = z - a.p[2], d = Math.hypot(dx, dz), level = Math.abs(a.p[1] - y) < 1.5
      a.held = talking === a.name
      const t = leapt[i] = Math.min(CALM, leapt[i] + dt), busy = t < BACK_AT
      const chair = a.clip === 'eat' || a.clip === 'sit' || a.clip === 'read' || a.clip === 'type' || a.clip === 'ground'
      if (risky && level && d < 16 && !chair && !a.indoor && t > SHAKE_UNTIL) {
        const to = dodge(-dx, -dz, ride.vx, ride.vz, l.scare > 0 ? 1.4 : 0)
        if (to) {
          leapt[i] = 0
          missed[i] = 0
          way[i * 2] = to[0]
          way[i * 2 + 1] = to[1]
          shout(a.p[0] + to[0] * LEAP, a.p[1], a.p[2] + to[1] * LEAP)
        }
      }
      // It counts once the scooter is level with them, not when they first jump.
      if (busy && !missed[i] && risky && d < NEAR_MISS && dx * ride.vx + dz * ride.vz > 0) { missed[i] = 1; stunt.near++ }
      const blocked = level && d < 1.15
      if (a.track) {
        const stopped = a.held || busy || (blocked && !(a.clip === 'run'))
        a.clip = a.speed > 2 ? 'run' : 'walk'
        if (stopped) a.clip = 'idle'
        else step(a, dt)
        a.time += stopped ? dt : (a.speed * dt) / (a.clip === 'run' ? STRIDE.run : STRIDE.walk)
      } else a.time += dt
      const seated = a.clip === 'eat' || a.clip === 'sit' || a.clip === 'read' || a.clip === 'type' || a.clip === 'ground'
      const turn = !seated && level && (a.held || (d < (a.npc ? 3.4 : 1.6) && a.clip !== 'run' && a.clip !== 'walk'))
      // Reetha moves to another counter with the chosen hostel, so named people's own record counts.
      const goal = turn || (busy && t > LEAP_SECONDS) ? Math.atan2(-dx, -dz) : (a.npc ?? a).heading
      a.facing += wrapTurn(goal - a.facing) * (1 - Math.exp(-7 * dt))
      if (a.npc) named ||= level && d < (a.npc.radius ?? 2.1)
      else if (level && d < least) { least = d; best = a }

      const far2 = Math.hypot(a.p[0] - ex, a.p[1] - ey, a.p[2] - ez)
      if (far2 > (a.indoor ? INDOOR_REACH : reach) || (a.indoor && Math.abs(a.p[1] - y) > 9)) continue
      ball.center.set(a.p[0], a.p[1] + 0.9, a.p[2])
      if (!frustum.intersectsSphere(ball)) continue
      // Insertion sort by distance: the list is short and nearly sorted from frame to frame.
      let k = count++
      while (k > 0 && away[k - 1] > far2) { away[k] = away[k - 1]; picked[k] = picked[k - 1]; k-- }
      away[k] = far2
      picked[k] = a
    }
    // People with something to say come first.
    if (named || risky) best = null
    l.stranger = best
    const free = !usePlayerState.getState().sitting
    stranger.position[0] = best && free ? best.p[0] : 0
    stranger.position[1] = best && free ? best.p[1] + 0.9 : AWAY
    stranger.position[2] = best && free ? best.p[2] : 0
    if (best) stranger.label = `Say hi to ${best.name}`

    let n = 0, f = 0
    const total = Math.min(count, limit)
    for (let i = 0; i < total; i++) {
      const a = picked[i], close = away[i] < NEAR, set = close ? near : far, at = close ? n++ : f++
      const c = Math.cos(a.facing) * a.tall, s = Math.sin(a.facing) * a.tall
      const e = m.elements
      e[0] = c; e[1] = 0; e[2] = -s; e[3] = 0; e[4] = 0; e[5] = a.tall; e[6] = 0; e[7] = 0
      e[8] = s; e[9] = 0; e[10] = c; e[11] = 0; e[12] = a.p[0]; e[13] = a.p[1]; e[14] = a.p[2]; e[15] = 1
      const who = index.get(a)!, t = leapt[who], off = t < BACK_AT ? aside(t) * LEAP : 0, clip = t < 0.6 ? 'leap' : t < SHAKE_UNTIL ? 'shake' : t < BACK_AT ? 'walk' : a.clip
      e[12] += way[who * 2] * off
      e[14] += way[who * 2 + 1] * off
      if (t < LEAP_SECONDS) e[13] += Math.sin((t / LEAP_SECONDS) * Math.PI) * 0.42
      set.m.setMatrixAt(at, m)
      const { frames } = CLIPS[clip], moving = clip === 'walk' || clip === 'run'
      const phase = clip === 'leap' ? (t / 0.6) * (frames - 1.01) : calm && !moving ? 0 : ((moving ? a.time : a.time / loopSeconds(clip)) % 1) * frames
      const frame = Math.floor(phase) % frames, start = CLIP_START[clip]
      set.anim.setXYZW(at, start + frame, start + ((frame + 1) % frames), phase - Math.floor(phase), a.row)
      const wide = a.clip === 'ground' ? 1.5 : 1.05
      e[0] = wide; e[2] = 0; e[5] = 1; e[8] = 0; e[10] = wide; e[13] = a.p[1] + 0.022
      shadows.setMatrixAt(i, m)
    }
    near.m.count = n
    far.m.count = f
    shadows.count = total
    near.m.instanceMatrix.needsUpdate = far.m.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = true
    near.anim.needsUpdate = far.anim.needsUpdate = true

    // Populate floating sweet/snack proximity name pills for closest visible actors within 9.5 m.
    let ti = 0
    for (let i = 0; i < total && ti < NAME_TAG_MAX; i++) {
      const a = picked[i], dist = away[i]
      if (dist > NAME_TAG_REACH) break
      proj.set(a.p[0], a.p[1] + 1.98 * a.tall, a.p[2]).project(camera)
      if (proj.z < -1 || proj.z > 1 || Math.abs(proj.x) > 0.98 || Math.abs(proj.y) > 0.98) continue
      const slot = nameTags[ti++]
      slot.name = a.name
      slot.x = (proj.x + 1) * 0.5
      slot.y = (1 - proj.y) * 0.5
      slot.alpha = dist < 6.2 ? 1 : Math.max(0, 1 - (dist - 6.2) / (NAME_TAG_REACH - 6.2))
      slot.named = a.npc !== null
    }
    for (let i = ti; i < NAME_TAG_MAX; i++) nameTags[i].alpha = 0
  })

  return (
    <>
      <primitive object={crowd.near.m} dispose={null} />
      <primitive object={crowd.far.m} dispose={null} />
      <primitive object={crowd.shadows} dispose={null} />
    </>
  )
}
