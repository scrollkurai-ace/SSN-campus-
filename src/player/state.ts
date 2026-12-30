import { Vector3 } from 'three'
import { create } from 'zustand'
import type { P3 } from '../types'

export interface ParkedBicycle { position: P3; heading: number }

/** Slow-changing player state for the UI. Anything that moves per frame lives in `playerPose` instead. */
export interface PlayerState {
  /** Nearest usable thing, or null. */
  prompt: { id: string; label: string } | null
  sitting: boolean
  /** Id of the bicycle being ridden, or null. */
  riding: string | null
  /** Where each used bicycle was last left. */
  parked: Record<string, ParkedBicycle>
  /** True while the last input came from a finger; shows the on-screen controls. */
  touch: boolean
  pointerLocked: boolean
  /** True while any panel holds the input. */
  inputBlocked: boolean
  /** Run toggle for the on-screen mobile/tablet button. Keyboard running uses hold-to-run Shift. */
  runLocked: boolean
  /** Explicit alias of mobile/tablet sprint toggle consumed alongside desktop Shift (`desktopShiftHeld || mobileRunActive`). */
  mobileRunActive: boolean
  reducedMotion: boolean
}

const media = (query: string) => (typeof matchMedia === 'function' ? matchMedia(query) : null)
const motionQuery = media('(prefers-reduced-motion: reduce)')

export const usePlayerState = create<PlayerState>()(() => ({
  prompt: null,
  sitting: false,
  riding: null,
  parked: {},
  touch: media('(hover: none) and (pointer: coarse)')?.matches ?? false,
  pointerLocked: false,
  inputBlocked: false,
  runLocked: false,
  mobileRunActive: false,
  reducedMotion: motionQuery?.matches ?? false,
}))

let motionOverride: boolean | null = null
/** Also marks the page, so styles follow the same choice. */
const syncMotion = () => {
  const reducedMotion = motionOverride ?? motionQuery?.matches ?? false
  if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-calm', reducedMotion)
  usePlayerState.setState({ reducedMotion })
}
motionQuery?.addEventListener('change', syncMotion)
syncMotion()

/** Force reduced motion on or off from a settings panel; null follows the operating system again. */
export function setReducedMotion(value: boolean | null) {
  motionOverride = value
  syncMotion()
}

export const useReducedMotion = () => usePlayerState((s) => s.reducedMotion)
/** For per-frame code, which must not subscribe. */
export const prefersReducedMotion = () => usePlayerState.getState().reducedMotion

/**
 * Live player pose, mutated in place every frame. Read it in `useFrame`; never keep it in React state.
 * `position` is the point on the floor between the feet. `heading` and `cameraYaw` use 0 = -z (north).
 */
export const playerPose = {
  position: new Vector3(),
  heading: 0,
  cameraYaw: 0,
  /** Horizontal speed in m/s. */
  speed: 0,
  grounded: false,
  /** False until the player has been placed in the world. */
  ready: false,
}

export interface Seat { position: P3; heading: number }

/** One-shot requests picked up by the player on its next frame. */
export const commands = {
  teleport: null as Seat | null,
  /** 'ground' sits down on the spot. */
  sit: null as Seat | 'ground' | null,
  stand: false,
  mount: null as string | null,
  dismount: false,
}

/**
 * Moves the player to a standing position. Safe to call at any time, even before the player has mounted. The
 * player is held still until there is floor under the target, then nudged clear if something solid is in the way.
 */
export function teleport(position: P3, heading: number) {
  commands.teleport = { position: [position[0], position[1], position[2]], heading }
  commands.sit = null
  commands.stand = true
}

/** Sits on a seat. `position` is the centre of the seat surface; `heading` is the way the sitter faces. */
export function sitAt(position: P3, heading: number) {
  commands.sit = { position: [position[0], position[1], position[2]], heading }
}
/** Sits on the ground where the player stands. */
export function sitDown() { commands.sit = 'ground' }
export function standUp() { commands.sit = null; commands.stand = true }

export function mountBicycle(id = 'bicycle') { commands.mount = id }
export function dismountBicycle() { commands.dismount = true }

/** Says whether the floor at a point is loaded. The world sets it; without one, everything is. */
export type FloorCheck = (x: number, y: number, z: number) => boolean
let floorCheck: FloorCheck = () => true
/**
 * For worlds that load in parts. Where the check says no, a player who arrives by teleport hangs still until it says
 * yes, however long that takes, and a player on foot is stopped at the door instead of walking onto nothing.
 */
export function setFloorCheck(check: FloorCheck | null) { floorCheck = check ?? (() => true) }
let driveCheck: FloorCheck = () => true
/** Says where a scooter may go. The game sets it, to keep them out of buildings. */
export function setDriveCheck(check: FloorCheck | null) { driveCheck = check ?? (() => true) }
export const mayDrive: FloorCheck = (x, y, z) => driveCheck(x, y, z)
export const isFloorLoaded: FloorCheck = (x, y, z) => floorCheck(x, y, z)

let cameraHolds = 0
/** Hands the camera to something else, such as a guided tour. Call the returned function to give it back. */
export function suspendPlayerCamera() {
  cameraHolds++
  let held = true
  return () => {
    if (held) cameraHolds--
    held = false
  }
}
export const isCameraSuspended = () => cameraHolds > 0

/** Returns the nearest empty stone bench seat within range of the player, or null. */
export type SeatCheck = (x: number, y: number, z: number) => Seat | null
let seatCheck: SeatCheck = () => null
export function setSeatCheck(check: SeatCheck | null) { seatCheck = check ?? (() => null) }
export const checkBenchSeat: SeatCheck = (x, y, z) => seatCheck(x, y, z)

/** Lightweight live status flags readable by Player without coupling `src/player` to UI panels. */
export const playerStatus = {
  dancing: false,
  eating: false,
  boostUntil: 0,
}
type DanceListener = (dancing: boolean) => void
let danceListener: DanceListener | null = null
export function setDanceListener(fn: DanceListener | null) { danceListener = fn }
export function setPlayerDance(dancing: boolean) {
  playerStatus.dancing = dancing
  danceListener?.(dancing)
}
/** Sets or toggles the mobile/tablet Run/Sprint state (never affects desktop Shift). */
export function setMobileRun(active: boolean) {
  usePlayerState.setState({ mobileRunActive: active, runLocked: active })
}
export function toggleMobileRun(): boolean {
  const next = !usePlayerState.getState().mobileRunActive
  if (next && playerStatus.dancing) setPlayerDance(false)
  setMobileRun(next)
  return next
}
/** Single source of truth for Dance (mobile pill, E prompt, G hotkey). Stands up / dismounts / clears sprint first so it never silently fails. */
export function togglePlayerDance(force?: boolean): boolean {
  const next = force ?? !playerStatus.dancing
  if (next) {
    const st = usePlayerState.getState()
    if (st.sitting) standUp()
    if (st.riding !== null) dismountBicycle()
    if (st.mobileRunActive || st.runLocked) setMobileRun(false)
  }
  setPlayerDance(next)
  return next
}
export function setPlayerEating(eating: boolean) { playerStatus.eating = eating }
export function setPlayerBoostUntil(untilMs: number) { playerStatus.boostUntil = untilMs }
