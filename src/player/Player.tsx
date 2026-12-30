import type { Ball } from '@dimforge/rapier3d-compat'
import { useFrame, useThree } from '@react-three/fiber'
import {
  CapsuleCollider, RigidBody, useBeforePhysicsStep, useRapier, type RapierCollider, type RapierRigidBody,
} from '@react-three/rapier'
import { memo, useEffect, useMemo, useRef, type RefObject } from 'react'
import { PerspectiveCamera, Vector3, type Group } from 'three'
import { isInsideOAT } from '../data/ssnMapLayout'
import { setDancing, useSession } from '../game/session'
import { useGame } from '../state/store'
import type { P3 } from '../types'
import { useAvatarRig } from './Avatar'
import { RiddenBicycle } from './Bicycle'
import { aimCamera, CAMERA_RADIUS, createCameraRig, placeCamera, turnCamera } from './camera'
import { freshDrive, kindOf, ride, stepDrive, DRIVE } from './drive'
import { attachInput, input, takePress } from './input'
import { clearPrompt, interact, refreshPrompt } from './interaction'
import { approachAngle, cameraRelative, clamp, damp, dampAngle, headingOf, moveAxes, wrapAngle } from './logic'
import { CAPSULE, CENTRE, createMotor, RIDE, restMotor, stepMotor, teleportMotor, type Motor } from './motor'
import { SEAT_HEIGHT, type AvatarPose } from './pose'
import { checkBenchSeat, commands, isCameraSuspended, mayDrive, playerPose, playerStatus, setDanceListener, setPlayerDance, usePlayerState, type Seat } from './state'
import { RiddenScooter } from './Vehicles'

export const SPEED = { walk: 2.1, run: 5.2, bike: 6.8, bikeFast: 9.5 }
const EYE = { stand: 1.56, sit: 1.2, ground: 0.78, ride: 1.58, scoot: 1.5 }
const KEY_TURN = 2.3
/** Degrees the lens opens at full boost, and metres the camera drops back. */
const RUSH = { lens: 18, pull: 1.3 }
const LENS = 60
const FALL_LIMIT = -3
const WORLD_SAFETY_BOUNDS = { x0: -575, x1: 635, z0: -315, z1: 425 }
const CLOCK_TOWER_SAFE: P3 = [0, 0.2, 18.5]
const SAVE_SECONDS = 4
const PROMPT_SECONDS = 0.1
/** A second fall this soon after a respawn means the saved spot is bad, so use the start instead. */
const REPEAT_FALL_SECONDS = 12

interface BodyRefs {
  body: RefObject<RapierRigidBody | null>
  collider: RefObject<RapierCollider | null>
  anchor: RefObject<Group | null>
}

/** Kept apart and memoised: re-rendering a RigidBody resets its position. */
const Capsule = memo(function Capsule({ body, collider, anchor }: BodyRefs) {
  const { rapier } = useRapier()
  const { DEFAULT, KINEMATIC_FIXED } = rapier.ActiveCollisionTypes
  return (
    <RigidBody ref={body} name="player" type="kinematicPosition" colliders={false} canSleep={false} enabledRotations={[false, false, false]}>
      {/* The extra collision type lets fixed sensors notice a kinematic player. */}
      <CapsuleCollider ref={collider} name="player" args={[CAPSULE.halfHeight, CAPSULE.radius]} activeCollisionTypes={DEFAULT | KINEMATIC_FIXED} />
      <group ref={anchor} />
    </RigidBody>
  )
})

const isPlace = (p: P3 | null): p is P3 => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && p[1] > FALL_LIMIT

export interface PlayerProps {
  /** Floor position to start from, and to return to after a bad fall. */
  spawn?: P3
  heading?: number
  /** Continue from the saved position when there is one, and keep saving it. Default true. */
  resume?: boolean
}

/** The player: physics, camera, avatar and input. Render once, inside `<Physics>`. */
export function Player({ spawn = [0, 0, 0], heading = 0, resume = true }: PlayerProps) {
  const { world, rapier, isPaused } = useRapier()
  const canvas = useThree((s) => s.gl.domElement)
  const colors = useGame((s) => s.avatar)
  const riding = usePlayerState((s) => s.riding)
  const avatar = useAvatarRig('high', true)

  const body = useRef<RapierRigidBody>(null)
  const collider = useRef<RapierCollider>(null)
  const anchor = useRef<Group>(null)
  const figure = useRef<Group>(null)
  const phase = useRef(0)
  const roll = useRef(0)
  const motor = useRef<Motor | null>(null)
  const ball = useRef<Ball | null>(null)

  const live = useMemo(() => ({
    camera: createCameraRig(),
    axes: { x: 0, y: 0 },
    drive: { gas: 0, steer: 0, drift: false, nitro: false },
    want: { x: 0, z: 0 },
    at: new Vector3(),
    target: new Vector3(),
    safe: new Vector3(),
    saved: new Vector3(Infinity, 0, 0),
    savedYaw: Infinity,
    savedBike: null as string | null,
    heading: 0,
    facing: 0,
    lean: 0,
    bikeSpeed: 0,
    /** Scooter: nose up or down, how far the lens is open, and how much the view shakes. */
    pitch: 0,
    rush: 0,
    shake: 0,
    knocks: 0,
    landings: 0,
    seat: null as Seat | null,
    seatBlend: 0,
    seatAt: new Vector3(),
    onGround: false,
    released: false,
    eye: EYE.stand,
    sinceSave: 0,
    sincePrompt: 0,
    sinceSafe: 0,
    sinceFall: REPEAT_FALL_SECONDS,
  }), [])

  const { drive } = live

  useEffect(() => attachInput(canvas), [canvas])
  useEffect(() => { avatar.setColors(colors) }, [avatar, colors])

  const resetRide = (heading: number) => { Object.assign(ride, freshDrive(heading), { speed: 0, air: 0 }) }

  const move = (to: P3, facing: number) => {
    const m = motor.current
    if (!m) return
    const safeTo: P3 = to.every(Number.isFinite) ? to : CLOCK_TOWER_SAFE
    const safeFacing = Number.isFinite(facing) ? facing : 0
    teleportMotor(m, safeTo)
    live.target.set(...safeTo)
    live.at.copy(live.target)
    live.heading = live.facing = wrapAngle(safeFacing)
    live.bikeSpeed = live.lean = 0
    resetRide(live.heading)
    aimCamera(live.camera, safeFacing, useGame.getState().view)
    playerPose.position.copy(live.target)
    playerPose.heading = playerPose.cameraYaw = live.heading
    playerPose.speed = 0
    playerPose.ready = true
  }

  useEffect(() => {
    if (!body.current || !collider.current) return
    const own = createMotor(rapier, world, body.current, collider.current)
    motor.current = own
    ball.current = new rapier.Ball(CAMERA_RADIUS)
    const saved = resume ? useGame.getState().lastPosition : null
    const start = isPlace(saved) ? saved : spawn
    const { lastHeading, lastBicycle } = useGame.getState()
    live.savedBike = null
    live.safe.set(...spawn)
    move(start, start === saved ? lastHeading ?? heading : heading)
    // Back on the bicycle they left on.
    if (start === saved && lastBicycle) usePlayerState.setState({ riding: live.savedBike = lastBicycle })
    return () => {
      motor.current = null
      playerPose.ready = false
      clearPrompt()
      usePlayerState.setState({ sitting: false, riding: null })
      live.seat = null
      live.onGround = false
      world.removeCharacterController(own.controller)
    }
    // Start values are read once; use `teleport` to move the player later.
  }, [world, rapier])

  const setSeat = (seat: Seat | 'ground' | null) => {
    live.seat = seat === 'ground' ? null : seat
    live.onGround = seat === 'ground'
    live.released = false
    if (live.seat) {
      const [x, y, z] = live.seat.position
      live.seatAt.set(x, y - SEAT_HEIGHT, z)
      // Preserve the exact 3rd-person camera orbit yaw so sitting never snaps the view.
      live.heading = wrapAngle(live.seat.heading)
    }
    if (seat) clearPrompt()
    usePlayerState.setState({ sitting: seat !== null, ...(seat !== null ? { runLocked: false, mobileRunActive: false } : {}) })
  }

  /** Leaves the bicycle on whichever side has room. */
  const dismount = () => {
    const { riding: id, parked } = usePlayerState.getState()
    const m = motor.current
    if (id === null || !m) return
    const { x, y, z } = playerPose.position
    const rightX = Math.cos(live.heading)
    const rightZ = -Math.sin(live.heading)
    let side = 0
    for (const s of [-1, 1]) {
      const ray = new rapier.Ray({ x, y: y + 0.5, z }, { x: rightX * s, y: 0, z: rightZ * s })
      if (!world.castRay(ray, 1, true, m.flags.still, undefined, m.collider)) { side = s * 0.6; break }
    }
    // Someone who gets off in mid-air must not leave the bicycle hanging there, or in the void beyond the ground.
    const bikeX = x + rightX * side, bikeZ = z + rightZ * side
    const drop = world.castRay(new rapier.Ray({ x: bikeX, y: y + 0.5, z: bikeZ }, { x: 0, y: -1, z: 0 }), 60, true, m.flags.still, undefined, m.collider)
    const position: P3 = drop ? [bikeX, Math.max(0, y + 0.5 - drop.timeOfImpact), bikeZ] : [live.safe.x, live.safe.y, live.safe.z]
    const spot = { position, heading: live.heading }
    live.bikeSpeed = 0
    ride.vx = ride.vz = 0
    usePlayerState.setState({ riding: null, runLocked: false, mobileRunActive: false, parked: { ...parked, [id]: spot } })
  }

  useEffect(() => {
    setDanceListener((next) => {
      if (useSession.getState().dancing !== next) setDancing(next)
    })
    return () => setDanceListener(null)
  }, [])

  const runCommands = () => {
    if (commands.teleport) {
      const { position, heading: facing } = commands.teleport
      commands.teleport = null
      if (usePlayerState.getState().sitting) setSeat(null)
      // The bicycle stays behind; it does not come along into a building.
      dismount()
      live.seatBlend = 0
      move(position, facing)
    }
    if (commands.stand) {
      commands.stand = false
      if (usePlayerState.getState().sitting) setSeat(null)
    }
    if (commands.dismount) {
      commands.dismount = false
      dismount()
    }
    if (commands.sit) {
      dismount()
      setSeat(commands.sit)
      commands.sit = null
    }
    if (commands.mount !== null) {
      if (usePlayerState.getState().sitting) setSeat(null)
      dismount()
      usePlayerState.setState({ riding: commands.mount, runLocked: false, mobileRunActive: false })
      commands.mount = null
      live.bikeSpeed = 0
      live.heading = live.camera.yaw
      resetRide(live.heading)
      clearPrompt()
    }
  }

  const runPresses = () => {
    const ui = usePlayerState.getState()
    if (takePress('view')) {
      const view = useGame.getState().view === 'first' ? 'third' : 'first'
      live.camera.pitch = view === 'first' ? 0 : Math.min(live.camera.pitch, -0.12)
      useGame.getState().set({ view })
    }
    if (takePress('bike') && ui.riding !== null) dismount()
    if (takePress('sit') && ui.riding === null && (ui.sitting || motor.current?.grounded)) {
      setSeat(ui.sitting ? null : (checkBenchSeat(live.at.x, live.at.y, live.at.z) ?? 'ground'))
    }
    if (takePress('interact')) {
      if (usePlayerState.getState().sitting) setSeat(null)
      else if (!interact()) dismount()
    }
  }

  /** One physics step on the scooter. */
  const driveStep = (m: Motor, dt: number) => {
    const { held, stick } = input, at = m.body.translation()
    takePress('jump')
    if (takePress('horn')) ride.horn++
    // A thumb pushed most of the way is full gas, so steering does not cost speed.
    drive.gas = clamp((held.forward > 0 ? 1 : 0) - (held.back > 0 ? 1 : 0) + clamp(stick.y * 1.6, -1, 1), -1, 1)
    drive.steer = clamp((held.right > 0 ? 1 : 0) - (held.left > 0 ? 1 : 0) + stick.x, -1, 1)
    drive.drift = held.jump > 0
    drive.nitro = held.run > 0
    if (m.hold > 0) ride.vx = ride.vz = 0
    else stepDrive(ride, drive, m.grounded, dt)
    // Doors: scooters stay outside.
    const ahead = 0.16, feet = at.y - CENTRE + 0.2
    if ((ride.vx || ride.vz) && mayDrive(at.x, feet, at.z) && !mayDrive(at.x + ride.vx * ahead, feet, at.z + ride.vz * ahead)) {
      if (Math.hypot(ride.vx, ride.vz) > 1) ride.refused++
      ride.vx = ride.vz = m.vx = m.vz = 0
    }
    stepMotor(m, ride.vx, ride.vz, false, 60, dt, RIDE)
    if (m.bumped > 0) {
      ride.vx = m.vx
      ride.vz = m.vz
      ride.knocks++
      ride.lastKnock = m.bumped
    } else if (m.vx === 0 && m.vz === 0) ride.vx = ride.vz = 0
    if (m.landed > 0.12) {
      ride.landings++
      ride.lastAir = m.landed
    }
    ride.air = m.grounded ? 0 : m.airTime
    ride.speed = m.speed
    live.heading = ride.heading
  }

  useBeforePhysicsStep(() => {
    const m = motor.current
    if (!m) return
    // `world.timestep` still holds the previous step here, which is the same fixed length.
    const dt = world.timestep
    const ui = usePlayerState.getState()
    if (ui.sitting) {
      restMotor(m)
      return
    }
    if (ui.riding !== null && kindOf(ui.riding) === 'scooter') {
      driveStep(m, dt)
      return
    }
    takePress('horn')
    const axes = moveAxes(live.axes, input.held, input.stick)
    const want = cameraRelative(live.want, axes, live.camera.viewYaw)
    const push = Math.hypot(want.x, want.z)
    const desktopShiftHeld = input.held.run > 0
    const wantRun = desktopShiftHeld || ui.mobileRunActive || ui.runLocked
    const fast = wantRun
    if (ui.riding !== null) {
      takePress('jump')
      let goal = 0
      if (push > 0.05) {
        const facing = headingOf(want.x, want.z)
        const before = live.heading
        live.heading = approachAngle(before, facing, (3.6 - live.bikeSpeed * 0.16) * dt)
        live.lean = damp(live.lean, (wrapAngle(live.heading - before) / dt) * live.bikeSpeed * 0.02, 6, dt)
        // Slow down for sharp turns instead of skidding sideways.
        const ahead = Math.max(0, Math.cos(wrapAngle(facing - live.heading)))
        goal = push * (fast ? SPEED.bikeFast : SPEED.bike) * (0.3 + 0.7 * ahead)
      } else {
        live.lean = damp(live.lean, 0, 6, dt)
      }
      live.bikeSpeed = Math.min(damp(live.bikeSpeed, goal, push > 0.05 ? 1.7 : 1.1, dt), m.speed + 2)
      stepMotor(m, -Math.sin(live.heading) * live.bikeSpeed, -Math.cos(live.heading) * live.bikeSpeed, false, 22, dt)
      return
    }
    const sess = useSession.getState()
    const jumped = takePress('jump')
    if ((playerStatus.dancing || sess.dancing) && (jumped || Math.hypot(axes.x, axes.y) > 0.2 || !isInsideOAT(live.at.x, live.at.z))) {
      setPlayerDance(false)
    }
    const boosted = Date.now() < Math.max(playerStatus.boostUntil, sess.mealBuffUntil)
    const speed = (fast ? SPEED.run : SPEED.walk) * (boosted ? 1.28 : 1)
    stepMotor(m, want.x * speed, want.z * speed, jumped, 13, dt)
  })

  useFrame(({ camera }, delta) => {
    const m = motor.current
    if (!m || !anchor.current || !figure.current || !ball.current) return
    const dt = Math.min(delta, 0.1)
    runCommands()
    runPresses()
    const ui = usePlayerState.getState()
    const { view } = useGame.getState()
    const calm = ui.reducedMotion
    const scooter = ride.active = ui.riding !== null && kindOf(ui.riding) === 'scooter'
    if (isPaused) m.speed = 0

    // Until a physics step has run, the interpolated transform still belongs to the place we left.
    if (m.steps > 1) anchor.current.getWorldPosition(live.at).y -= CENTRE
    else live.at.copy(live.target)
    live.sinceFall += dt
    const badPos = !Number.isFinite(live.at.x) || !Number.isFinite(live.at.y) || !Number.isFinite(live.at.z)
    const outOfBounds = badPos || live.at.x < WORLD_SAFETY_BOUNDS.x0 || live.at.x > WORLD_SAFETY_BOUNDS.x1 || live.at.z < WORLD_SAFETY_BOUNDS.z0 || live.at.z > WORLD_SAFETY_BOUNDS.z1
    if (badPos || live.at.y < FALL_LIMIT || outOfBounds) {
      const again = live.sinceFall < REPEAT_FALL_SECONDS
      live.sinceFall = 0
      resetRide(again || badPos ? 0 : live.heading)
      const fallback: P3 = again || badPos ? CLOCK_TOWER_SAFE : outOfBounds ? (isPlace(spawn) ? spawn : CLOCK_TOWER_SAFE) : (isPlace([live.safe.x, live.safe.y, live.safe.z]) ? [live.safe.x, live.safe.y, live.safe.z] : CLOCK_TOWER_SAFE)
      move(fallback, again || badPos ? 0 : heading)
    }

    const walking = Math.hypot(live.axes.x, live.axes.y)
    if (ui.sitting) {
      // Keys still held from walking up must be let go before they can stand the player up again.
      const wish = Math.hypot(moveAxes(live.axes, input.held, input.stick).x, live.axes.y) > 0.3 || input.presses.jump
      if (!wish) live.released = true
      else if (live.released) setSeat(null)
      input.presses.jump = false
    } else if (ui.riding === null) {
      if (view === 'first') live.heading = live.camera.viewYaw
      else if (walking > 0.05 && m.hold === 0) live.heading = headingOf(live.want.x, live.want.z)
    }

    // Camera direction.
    const turn = (input.held.turnLeft > 0 ? 1 : 0) - (input.held.turnRight > 0 ? 1 : 0)
    turnCamera(live.camera, input.lookX + turn * KEY_TURN * dt, input.lookY, input.zoom, view, dt)
    input.lookX = input.lookY = input.zoom = 0
    if (scooter) {
      // The view swings in behind the scooter, more quickly the faster it goes.
      if (live.camera.idle > 0.7 && ride.speed > 1.5 && drive.gas > -0.05) {
        live.camera.yaw = dampAngle(live.camera.yaw, live.heading - ride.slip * 0.4, 1.6 + ride.speed * 0.16, dt)
        if (view === 'third') live.camera.pitch = damp(live.camera.pitch, -0.2, 1.5, dt)
      }
    } else if (ui.riding !== null && !calm && live.camera.idle > 1.2 && live.axes.y > 0.2) {
      live.camera.yaw = dampAngle(live.camera.yaw, live.heading, 1.4, dt)
    }

    // Figure. The physics body stays put while seated, so standing up always returns to a clear spot.
    const { sitting } = usePlayerState.getState()
    live.seatBlend = damp(live.seatBlend, sitting && live.seat ? 1 : 0, 11, dt)
    if (live.seatBlend < 0.002) live.seatBlend = 0
    const shown = playerPose.position.copy(live.at)
    if (live.seatBlend > 0) shown.lerp(live.seatAt, live.seatBlend)
    if (!Number.isFinite(shown.x) || !Number.isFinite(shown.y) || !Number.isFinite(shown.z)) shown.set(...CLOCK_TOWER_SAFE)
    live.facing = dampAngle(live.facing, Number.isFinite(live.heading) ? live.heading : 0, ui.riding !== null || view === 'first' ? 40 : 13, dt)
    figure.current.position.copy(shown)
    figure.current.rotation.set(0, Number.isFinite(live.facing) ? live.facing : 0, 0, 'YXZ')

    const liveSess = useSession.getState()
    const eatingNow = playerStatus.eating || (liveSess.eatingMeal !== null && Date.now() < liveSess.eatingMeal.until)
    const dancingNow = playerStatus.dancing || liveSess.dancing
    let pose: AvatarPose = 'idle'
    if (sitting) pose = live.onGround ? 'sitGround' : eatingNow ? 'eat' : 'sit'
    else if (scooter) pose = 'scoot'
    else if (ui.riding !== null) pose = 'ride'
    else if (!m.grounded && m.airTime > 0.16 && m.hold === 0) pose = 'jump'
    else if (m.speed > 3.4) pose = 'run'
    else if (m.speed > 0.15) pose = 'walk'
    else if (dancingNow) pose = 'dance'
    const { phase: before } = avatar
    avatar.update(dt, pose, m.speed, calm)
    if (scooter) {
      const fast = Math.min(1, ride.speed / 9), nose = m.grounded ? Math.atan2(m.climb, Math.max(4, ride.speed)) : clamp(m.vy * 0.05, -0.35, 0.4)
      live.lean = damp(live.lean, -ride.steer * fast * (ride.drifting ? 0.46 : 0.34), 9, dt)
      live.pitch = damp(live.pitch, nose + (ride.boosting && m.grounded ? 0.09 : 0), 10, dt)
      figure.current.rotation.x = live.pitch
      figure.current.rotation.z = calm ? 0 : live.lean
    } else if (ui.riding !== null) {
      phase.current = avatar.phase
      roll.current = (roll.current + (m.speed / 0.33) * dt) % (Math.PI * 2)
      // Coasting: keep the feet still when nobody is pedalling.
      if (walking < 0.05) avatar.phase = phase.current = before
      figure.current.rotation.z = calm ? 0 : Math.max(-0.3, Math.min(0.3, live.lean))
    }

    // Camera position.
    const eye = sitting ? (live.onGround ? EYE.ground : EYE.sit) : scooter ? EYE.scoot : ui.riding !== null ? EYE.ride : EYE.stand
    live.eye = damp(live.eye, eye, calm ? 100 : 9, dt)
    // Speed is felt through the lens, a longer boom and a little shaking. None of it in calm mode.
    const rush = scooter && !calm ? clamp((ride.speed - 5) / (DRIVE.boost - 5), 0, 1) : 0
    live.rush = damp(live.rush, rush, ride.boosting ? 5 : 3, dt)
    if (live.rush < 0.004) live.rush = 0
    live.camera.pull = live.rush * RUSH.pull
    if (live.landings !== ride.landings) live.shake = Math.max(live.shake, Math.min(1, ride.lastAir))
    if (live.knocks !== ride.knocks) live.shake = Math.max(live.shake, Math.min(1, ride.lastKnock / 10))
    live.landings = ride.landings
    live.knocks = ride.knocks
    live.shake = damp(live.shake, 0, 7, dt)
    if (isCameraSuspended()) {
      live.camera.fresh = true
      avatar.mesh.visible = true
    } else {
      const { EXCLUDE_SENSORS, ONLY_FIXED } = rapier.QueryFilterFlags
      avatar.mesh.visible = placeCamera(
        live.camera, camera, shown, live.eye, view, world, ball.current, m.collider, EXCLUDE_SENSORS | ONLY_FIXED, calm, dt,
      )
      const lens = LENS + live.rush * RUSH.lens
      if (camera instanceof PerspectiveCamera && Math.abs(camera.fov - lens) > 0.02) {
        camera.fov = lens
        camera.updateProjectionMatrix()
      }
      if (scooter && !calm && live.shake > 0.01) {
        const t = performance.now() * 0.001
        camera.position.y += Math.sin(t * 71) * live.shake * 0.07
        camera.rotation.z += Math.sin(t * 53) * live.shake * 0.02
      }
    }

    playerPose.heading = live.heading
    playerPose.cameraYaw = live.camera.viewYaw
    playerPose.speed = sitting ? 0 : m.speed
    playerPose.grounded = m.grounded

    live.sincePrompt += dt
    if (live.sincePrompt > PROMPT_SECONDS) {
      live.sincePrompt = 0
      if (sitting) clearPrompt()
      else refreshPrompt(live.at.x, live.at.y, live.at.z)
    }

    // Remember solid ground only after standing on it for a while, so edges are not saved.
    live.sinceSafe = m.grounded && !sitting ? live.sinceSafe + dt : 0
    if (live.sinceSafe > 1) {
      live.sinceSafe = 0
      live.safe.copy(live.at)
    }
    live.sinceSave += dt
    const bike = usePlayerState.getState().riding, yaw = live.camera.viewYaw
    const moved = bike !== live.savedBike || (live.sinceSave > SAVE_SECONDS && (live.saved.distanceToSquared(live.at) > 1 || Math.abs(wrapAngle(yaw - live.savedYaw)) > 0.2))
    if (resume && moved && m.grounded) {
      live.sinceSave = 0
      live.saved.copy(live.at)
      live.savedYaw = yaw
      live.savedBike = bike
      const round = (n: number) => Math.round(n * 100) / 100
      useGame.getState().set({ lastPosition: [round(live.at.x), round(live.at.y), round(live.at.z)], lastHeading: round(yaw), lastBicycle: bike })
    }
  })

  return (
    <>
      <Capsule body={body} collider={collider} anchor={anchor} />
      <group ref={figure}>
        <primitive object={avatar.mesh} castShadow receiveShadow />
        {riding !== null && (kindOf(riding) === 'scooter' ? <RiddenScooter id={riding} /> : <RiddenBicycle phase={phase} roll={roll} />)}
      </group>
    </>
  )
}
