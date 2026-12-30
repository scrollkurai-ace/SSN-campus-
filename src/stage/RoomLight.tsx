import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { type InstancedMesh, type Mesh, type Object3D, type Scene, Sphere, Vector3 } from 'three'
import { env, nightFactor, QUALITY } from '../env'
import { carve, type WallBox } from '../env/roomField'
import { RoomProbe } from '../env/roomProbe'
import { FIELD_REACH, room, ROOMS, VOLUME } from '../env/roomShader'
import { playerPose } from '../player'
import { useGame } from '../state/store'
import { AROUND, type Fan, lookIn, measureRoom, overlap, seeRoom, shared, wallsAround } from './roomPlace'
import { nearestRooms, type Zone, zoneAt } from './zones'

const CHECK_SECONDS = 0.15
/** The share of what is around the player that a place must have seen to go on serving, and below which it is plainly another room. */
const KNOWN = 0.5, ELSEWHERE = 0.15
/** How long it may fall between the two, behind a pillar say, before another place is captured. */
const HIDDEN_SECONDS = 0.45
const FADE_SECONDS = 0.7
/** Two places that share more than this of the smaller one's floor are the same room, seen twice. */
const SAME = 0.5
/** After a jump in the hour, the longest wait for the light to come to rest before it is captured anyway. */
const UNSTEADY_SECONDS = 3
/** Least time between two captures of the same place, for new content and for changing light. */
const CONTENT_SECONDS = 1.2, LIGHT_SECONDS = 5
/** Textures are kept this long after going outside, for people who only step out. */
const KEEP_SECONDS = 10
const FAR_FROM_EYE = 15
const WARM_FRAMES = 6
const CARVE_MS = 1.2
/** Even light in the first look, as a share of the usual. Less of it leaves more to the windows and lamps that are really there. */
const ROUGH_EVEN = 0.4

interface Place {
  zone: Zone | null
  floor: number
  eye: Vector3; lo: Vector3; hi: Vector3; overLo: Vector3; overHi: Vector3
  /** What the camera can see, and the share it knew of the player's surroundings when it was placed. */
  fan: Fan | null; knew: number
  /** Where the player stood. */
  from: Vector3
  /** Its colour and level against even light. */
  tone: Vector3
  weight: number; goal: number
  lit: number
  /** Conditions when it was captured. */
  content: number; night: number; level: number; sun: Vector3; power: number
  age: number
  /** Captures in a row that new content asked for. Each waits twice as long as the one before, in case something keeps blinking. */
  again: number
}
const place = (): Place => ({
  zone: null, floor: 0, eye: new Vector3(), from: new Vector3(), lo: new Vector3(), hi: new Vector3(), overLo: new Vector3(), overHi: new Vector3(),
  fan: null, knew: 1, tone: new Vector3(1, 1, 1), weight: 0, goal: 0, lit: 0,
  content: 0, night: 0, level: 1, sun: new Vector3(), power: 0, age: 0, again: 0,
})

type Step = 'walls' | 'rough' | 'light' | 'look'
interface Job { slot: number; step: Step; n: number; walls: WallBox[]; low: Vector3; high: Vector3 }

const ball = new Sphere(), ONE = new Vector3(1, 1, 1), low = new Vector3(), high = new Vector3()

/** A number that changes when something is added to, removed from, shown or hidden in the box. Moving figures do not count. */
function contentOf(scene: Scene, skip: Object3D | null, lo: Vector3, hi: Vector3): number {
  let sum = 0
  const visit = (o: Object3D) => {
    if (!o.visible || o === skip || o.userData.passing) return
    const m = o as Mesh & Partial<InstancedMesh>
    if (m.isMesh && !(o as { isSkinnedMesh?: boolean }).isSkinnedMesh && m.frustumCulled) {
      const own = m.isInstancedMesh ? m.boundingSphere : m.geometry.boundingSphere
      if (own) {
        ball.copy(own).applyMatrix4(m.matrixWorld)
        const { x, y, z } = ball.center, r = ball.radius
        if (x + r > lo.x && x - r < hi.x && y + r > lo.y && y - r < hi.y && z + r > lo.z && z - r < hi.z) sum = (sum + Math.imul(o.id, 2654435761)) | 0
      }
    }
    for (const c of o.children) visit(c)
  }
  visit(scene)
  return sum
}

const level = () => 0.2126 * room.up.x + 0.7152 * room.up.y + 0.0722 * room.up.z
const phone = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/**
 * Lights the room the player is in. Entering one starts a job of small steps, one a frame: collect its walls, look round from
 * its middle, work out the soft light, look round again in that light for reflections, then fade the result in. Two places
 * exist at most, so the room just left stays lit while its door is open. Nothing extra is drawn between jobs.
 */
export function RoomLight({ player }: { player: RefObject<Object3D | null> }) {
  const { world, rapier } = useRapier()
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const quality = useGame((s) => s.quality)
  const probe = useRef<RoomProbe | null>(null)
  const look = useMemo(() => lookIn(world, rapier, true), [world, rapier]), touch = useMemo(() => lookIn(world, rapier), [world, rapier])
  const size = useMemo(() => { const n = QUALITY[quality].roomMirror; return n && phone() ? Math.min(n, 128) : n }, [quality])

  const live = useMemo(() => ({
    places: [place(), place()], top: 0, job: null as Job | null,
    sinceCheck: CHECK_SECONDS, hidden: 0, outside: 0, content: 0, wait: 0,
    /** The player's own surroundings, and where they were last looked at. */
    around: null as Fan | null, at: new Vector3(), looked: 0,
    /** Light at the last check, and for how long it has been changing. */
    night: 0, level: 0, power: 0, sun: new Vector3(), moving: 0,
    warm: 0,
  }), [])

  useEffect(() => () => {
    probe.current?.dispose()
    probe.current = null
    live.job = null
    live.warm = 0
    live.places = [place(), place()]
    room.tone.copy(ONE)
    room.shelter = room.weightA = room.weightB = room.litA = room.litB = 0
    room.cubeA = room.cubeB = room.lightA = room.lightB = room.wallsA = room.wallsB = null
  }, [size, gl, live])

  /** Hands both places to the shaders, the newer one on top. */
  const publish = (only?: number) => {
    const maps = probe.current?.maps ?? [], bottom = 1 - live.top
    const a = live.places[bottom], b = live.places[live.top], ma = maps[bottom], mb = maps[live.top]
    room.loA.copy(a.lo); room.hiA.copy(a.hi); room.eyeA.copy(a.eye)
    room.loB.copy(b.lo); room.hiB.copy(b.hi); room.eyeB.copy(b.eye)
    room.overLoA.copy(a.overLo); room.overHiA.copy(a.overHi); room.overLoB.copy(b.overLo); room.overHiB.copy(b.overHi)
    room.weightA = ma ? (only === bottom ? 1 : a.weight) : 0; room.litA = a.lit
    room.weightB = mb ? (only === live.top ? 1 : b.weight) : 0; room.litB = b.lit
    room.tone.copy(ONE).lerp(a.tone, room.weightA * a.lit).lerp(b.tone, room.weightB * b.lit)
    room.cubeA = ma?.cube?.texture ?? null; room.lightA = ma?.light?.texture ?? null; room.wallsA = ma?.walls ?? null
    room.cubeB = mb?.cube?.texture ?? null; room.lightB = mb?.light?.texture ?? null; room.wallsB = mb?.walls ?? null
  }

  const face = (at: Vector3, n: number, slot: number | 'rough') => {
    const hide = player.current, shown = hide?.visible ?? false
    if (hide) hide.visible = false
    // The first look sees only even light, so that no capture depends on the one before it.
    if (slot === 'rough') { room.weightA = room.weightB = 0; room.tone.copy(ONE) } else publish(slot)
    const { shelter } = room, dim = slot === 'rough' ? ROUGH_EVEN : 1
    room.shelter = 1
    room.up.multiplyScalar(dim); room.down.multiplyScalar(dim)
    try { probe.current!.face(scene, at, n, slot) } finally {
      room.shelter = shelter
      room.up.divideScalar(dim); room.down.divideScalar(dim)
      if (hide) hide.visible = shown
      publish()
    }
  }

  const start = (zone: Zone, feet: Vector3, again = 0) => {
    if (size && live.warm < 1 && live.hidden < 2) return
    live.warm = WARM_FRAMES
    // Take the place that is not in use, or the one that knows less about here once it has faded.
    const known = live.places.map((p) => (p.weight === 0 ? -1 : p.fan && live.around && p.zone === zone ? shared(live.around, p.fan) : 0))
    const slot = known[live.top] < known[1 - live.top] ? live.top : 1 - live.top
    const p = live.places[slot]
    if (p.weight > 0) { p.goal = 0; return }
    const found = measureRoom(look, touch, zone, feet)
    if (!found) { live.wait = 0.2; return }
    p.zone = zone; p.floor = feet.y; p.lit = 0; p.goal = 0; p.age = 0; p.again = again
    p.from.copy(feet); p.eye.copy(found.eye); p.lo.copy(found.lo); p.hi.copy(found.hi)
    p.overLo.copy(found.overLo); p.overHi.copy(found.overHi); p.fan = found.fan; p.tone.copy(ONE)
    p.knew = live.around ? shared(live.around, found.fan) : 1
    p.night = nightFactor.current; p.level = level(); p.sun.copy(env.lightDirection); p.power = env.lightIntensity
    p.content = live.content = contentOf(scene, player.current, p.lo, p.hi)
    probe.current ??= new RoomProbe(gl, size)
    const maps = probe.current.open(slot)
    ;(maps.walls.image.data as Uint8Array).fill(255)
    live.job = {
      slot, step: 'walls', n: 0, walls: wallsAround(world, rapier, low.copy(p.lo).sub(p.overLo), high.copy(p.hi).add(p.overHi), FIELD_REACH),
      low: p.lo.clone().sub(p.eye), high: p.hi.clone().sub(p.eye),
    }
  }

  const advance = (job: Job) => {
    const p = live.places[job.slot], own = probe.current!, maps = own.maps[job.slot]
    if (job.step === 'walls') {
      const until = performance.now() + CARVE_MS, data = maps.walls.image.data as Uint8Array
      low.copy(p.lo).sub(p.overLo); high.copy(p.hi).add(p.overHi)
      while (job.n < job.walls.length && performance.now() < until) carve(data, low, high, FIELD_REACH, job.walls[job.n++])
      if (job.n < job.walls.length) return
      maps.walls.needsUpdate = true
      if (size) { job.step = 'rough'; job.n = 0 } else finish(job)
    } else if (job.step === 'rough') {
      face(p.eye, job.n++, 'rough')
      if (job.n === 6) { job.step = 'light'; job.n = -1 }
    } else if (job.step === 'light') {
      if (job.n < 0) own.light(job.low, job.high)
      else for (let i = 0; i < 2; i++) own.layer(job.slot, job.n * 2 + i, job.low, job.high, p.level)
      if (++job.n === VOLUME.y) { job.step = 'look'; job.n = 0; p.lit = 1; weigh(job.slot, p) }
    } else {
      face(p.eye, job.n++, job.slot)
      if (job.n === 6) finish(job)
    }
  }

  /** Works out how the captured light compares with even light, for what lies outside the box. */
  const weigh = (slot: number, p: Place) => {
    const { x, y, z } = low.copy(room.up).add(room.down).multiplyScalar(0.5 / Math.PI), { from } = p, at = from.clone()
    void probe.current!.average(slot).then((mean) => {
      if (!mean || !at.equals(p.from) || !p.lit) return
      p.tone.set(mean[0] / Math.max(1e-3, x), mean[1] / Math.max(1e-3, y), mean[2] / Math.max(1e-3, z)).clampScalar(0.4, 2)
    })
  }

  /** Goes through every kind of step once at the start of a visit, while things are still loading, so that the first room does not stutter. */
  const warmUp = () => {
    if (live.warm === 0) {
      live.warm = 0.5
      const own = (probe.current ??= new RoomProbe(gl, size))
      void own.prepare().then(() => { if (probe.current === own && live.warm < 1) live.warm = 1 })
    } else if (live.warm >= 1 && !live.job) {
      const own = probe.current!, { x, y, z } = playerPose.position
      // Both places are still empty here: making a real one ends this.
      if (live.warm === 1) { own.open(0); own.open(1) }
      if (live.warm === 2) face(low.set(x, y + 1.5, z), 0, 'rough')
      if (live.warm === 3) { own.light(low.setScalar(-5), high.setScalar(5)); own.layer(0, 0, low, high, 1) }
      if (live.warm === 4) void own.average(0)
      if (live.warm === 5) face(low.set(x, y + 1.5, z), 0, 1)
      live.warm++
    }
  }

  const finish = (job: Job) => {
    live.places[job.slot].goal = 1
    live.top = job.slot
    live.job = null
  }

  /** The share of the player's surroundings that a place has seen; 1 if it was made for this very spot. */
  const knows = (p: Place, zone: Zone, feet: Vector3): number => {
    if (p.zone !== zone || !p.fan || !live.around || Math.abs(feet.y - p.floor) > 1.4) return 0
    if (feet.distanceToSquared(p.from) < 0.25) return 1
    if (Math.hypot(feet.x - p.eye.x, feet.z - p.eye.z) > FAR_FROM_EYE) return 0
    // Some spots are seen badly from everywhere. A place need not get better than it was.
    return Math.min(1, shared(live.around, p.fan) / Math.min(1, p.knew + 0.1))
  }

  const check = (zone: Zone | null) => {
    const feet = playerPose.position
    nearestRooms(feet.x, feet.y, feet.z, room.boxLo, room.boxHi, ROOMS)
    if (!zone) {
      live.hidden = 0
      live.job = null
      live.around = null
      return
    }
    // Doors open and rooms load around someone who stands still, so look again now and then in any case.
    live.looked += CHECK_SECONDS
    if (!live.around || live.looked > 1 || feet.distanceToSquared(live.at) > 0.25) {
      live.looked = 0
      live.around = seeRoom(look, feet.x, feet.y + 1.45, feet.z, AROUND + 2)
      live.at.copy(feet)
    }
    if (live.job) {
      // Teleported or walked on: what is being captured is no longer wanted.
      if (knows(live.places[live.job.slot], zone, feet) < ELSEWHERE) live.job = null
      else return
    }
    const now = level(), night = nightFactor.current
    const steady = Math.abs(now - live.level) < 0.01 * now && Math.abs(night - live.night) < 0.004
      && Math.abs(env.lightIntensity - live.power) < 0.02 && env.lightDirection.dot(live.sun) > 0.9999
    live.level = now; live.night = night; live.power = env.lightIntensity; live.sun.copy(env.lightDirection)
    live.moving = steady ? 0 : live.moving + CHECK_SECONDS
    if (live.wait > 0) return
    let best = -1, most = 0
    live.places.forEach((p, i) => {
      const known = p.goal === 1 ? knows(p, zone, feet) : 0
      if (known > most) { most = known; best = i }
    })
    if (most < KNOWN) {
      live.hidden += CHECK_SECONDS
      if (most < ELSEWHERE || live.hidden >= HIDDEN_SECONDS) start(zone, feet)
      return
    }
    live.hidden = 0
    const p = live.places[best], other = live.places[1 - best]
    if (p.weight === 1 && best === live.top && other.goal === 1 && overlap(p, other) > SAME) other.goal = 0
    if (p.age < CONTENT_SECONDS * 2 ** p.again) return
    const content = contentOf(scene, player.current, p.lo, p.hi)
    const settled = content === live.content
    live.content = content
    const changed = p.age > LIGHT_SECONDS && size > 0 && (steady || live.moving > UNSTEADY_SECONDS) && (
      Math.abs(now - p.level) > 0.1 * p.level || Math.abs(night - p.night) > 0.15
      || Math.abs(env.lightIntensity - p.power) > 0.45 || (env.lightIntensity > 0.3 && env.lightDirection.dot(p.sun) < 0.993)
    )
    if (content !== p.content && settled) start(zone, feet, Math.min(5, p.again + 1))
    else if (changed) start(zone, feet)
  }

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    room.shelter = env.shelter
    live.wait = Math.max(0, live.wait - dt)
    if (!playerPose.ready) return
    if (size && live.warm < WARM_FRAMES) warmUp()
    live.sinceCheck += dt
    if (live.sinceCheck >= CHECK_SECONDS) {
      live.sinceCheck = 0
      const { x, y, z } = playerPose.position
      const zone = zoneAt(x, y, z)
      check(zone && zone.indoor !== false ? zone : null)
    }
    for (const p of live.places) {
      p.age += dt
      const step = dt / FADE_SECONDS
      p.weight = p.weight < p.goal ? Math.min(p.goal, p.weight + step) : Math.max(p.goal, p.weight - step)
    }
    if (live.job) advance(live.job)
    // Not in the middle of warming up: its later steps draw into what its first one made.
    if (env.shelter === 0 && !live.job && (!size || live.warm >= WARM_FRAMES)) {
      live.outside += dt
      if (probe.current?.maps.length && live.outside > KEEP_SECONDS) {
        // The programs stay: compiling them again at the next door would hold up the picture.
        probe.current.release()
        live.places = [place(), place()]
      }
    } else live.outside = 0
    publish()
  })
  return null
}
