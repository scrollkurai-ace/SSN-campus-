import { create } from 'zustand'
import type { MiniId } from './rules'

import type { PlaqueId } from './supabase'

/** What is on screen right now. Never saved. */
export interface Option { label: string; act?: () => Talk | void; strong?: boolean }
export interface Talk { actor: string; name: string; role: string; lines: string[]; options?: Option[]; onEnd?: () => void }
export interface Toast { id: number; kind: 'xp' | 'quest' | 'badge' | 'find' | 'note'; title: string; text?: string; xp?: number; /** Names something approximated in the campus layout. */ guess?: boolean; /** Offers to load the page again. */ reload?: boolean }
export type PanelId = 'start' | 'explore' | 'journal' | 'map' | 'options' | 'order' | 'rest' | 'finale' | 'guestbook' | 'leaderboard' | 'mess' | 'snacks' | 'coffee'
export interface MiniState { id: MiniId; phase: 'ready' | 'play' | 'over'; score: number; left: number; night: boolean; message: string }
export interface MealState { id: string; label: string; quote: string; tableIdx: number; until: number }
export interface SnackState { id: string; label: string; quote: string; until: number }

interface Session {
  panel: PanelId | null
  talk: Talk | null
  toasts: Toast[]
  /** A short full-screen card while the clock moves. */
  card: { title: string; text: string } | null
  /** Building whose room is still loading around the player, or null. */
  opening: string | null
  mini: MiniState | null
  /** Index of the tour stop, or null. */
  tour: number | null
  /** Seconds left to deliver a hot order; null when nothing is cooling. */
  cooling: number | null
  /** Where the marker is pointing. Set rarely; live distance is in `guide`. */
  leadNote: string
  /** Plaque currently open in the Alumni Avenue guestbook, or `'all'` from the Alumni Memories Tree. */
  activePlaque: PlaqueId | 'all'
  /** Most recent finished Campus Dash run, ready to post to the leaderboard. */
  lastDash: { time: number; puffs: number; posted?: boolean } | null
  /** Whether the Main Gate watchman has verified the player's SSN ID card this session. */
  idVerified: boolean
  /** Counter incremented each time the player flashes their SSN Student ID Card overlay. */
  idCardFlash: number
  /** Active Hostel Mess meal & seated eating animation. */
  eatingMeal: MealState | null
  /** Active Campus Snacks & Beverages refresh animation (stays at store, never teleports). */
  activeSnack: SnackState | null
  /** Epoch ms until the Hostel Mess / Snacks stamina/speed boost expires. */
  mealBuffUntil: number
  /** True while the player is dancing at OAT Instincts. */
  dancing: boolean
  /** Count of completed Story Mode or Guided Tour sessions (used for gentle Coffee nudge). */
  milestonesDone: number
  /** Panel to restore when closing the Coffee Support modal (so opening from Start returns to Start). */
  coffeeReturnPanel: PanelId | null
  /** Active interactive campus sport mini-game HUD (Shuttle, Basketball, Cricket, Football, Tennis, Gym). */
  sportHud: {
    id: string
    title: string
    subtitle: string
    score: number
    target?: string
    shotsLeft?: number
    status: string
    timingPct?: number
    actionLabel: string
    zone?: [number, number]
  } | null
  /** A polite line for screen readers. */
  spoken: string
}
export const useSession = create<Session>()(() => ({
  panel: 'start', talk: null, toasts: [], card: null, opening: null, mini: null, tour: null, cooling: null, leadNote: '', activePlaque: 'batch-1996', lastDash: null, idVerified: false, idCardFlash: 0, eatingMeal: null, activeSnack: null, mealBuffUntil: 0, dancing: false, milestonesDone: 0, coffeeReturnPanel: null, sportHud: null, spoken: '',
}))
export const show = (panel: PanelId | null) => useSession.setState({ panel })
export const openPlaque = (activePlaque: PlaqueId | 'all') => useSession.setState({ activePlaque, panel: 'guestbook' })
export const openAlumniTree = () => useSession.setState({ activePlaque: 'all', panel: 'guestbook' })
export const flashIdCard = () => useSession.setState((s) => ({ idVerified: true, idCardFlash: s.idCardFlash + 1 }))
export const openMessMenu = () => useSession.setState({ panel: 'mess' })
export const openSnacksMenu = () => useSession.setState({ panel: 'snacks' })
export const startMeal = (meal: Omit<MealState, 'until'>, eatMs = 3800, buffMs = 60_000) => {
  const now = Date.now()
  useSession.setState({ panel: null, eatingMeal: { ...meal, until: now + eatMs }, mealBuffUntil: now + buffMs })
}
export const clearMeal = () => useSession.setState({ eatingMeal: null })
export const startSnack = (snack: Omit<SnackState, 'until'>, eatMs = 3200, buffMs = 60_000) => {
  const now = Date.now()
  useSession.setState({ panel: null, activeSnack: { ...snack, until: now + eatMs }, mealBuffUntil: now + buffMs })
}
export const clearSnack = () => useSession.setState({ activeSnack: null })
export const setDancing = (dancing: boolean) => useSession.setState({ dancing })
export const setSportHud = (sportHud: Session['sportHud']) => useSession.setState({ sportHud })
export const boostPlayer = (buffMs = 60_000) => useSession.setState({ mealBuffUntil: Date.now() + buffMs })
export const openCoffeeModal = () => useSession.setState((s) => ({ coffeeReturnPanel: s.panel === 'coffee' ? s.coffeeReturnPanel : s.panel, panel: 'coffee' }))
export const closeCoffeeModal = () => useSession.setState((s) => ({ panel: s.coffeeReturnPanel, coffeeReturnPanel: null }))
export const recordMilestoneDone = () => useSession.setState((s) => ({ milestonesDone: s.milestonesDone + 1 }))

let next = 1
export function toast(t: Omit<Toast, 'id'>) {
  const id = next++
  useSession.setState((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }], spoken: [t.title, t.guess && 'Approx.', t.text, t.xp ? `${t.xp} XP` : ''].filter(Boolean).join('. ') }))
  setTimeout(() => useSession.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.reload ? 14_000 : t.kind === 'xp' ? 2600 : 5200)
}

/** Live guidance, written several times a second and read by the marker, the sign and the map. */
export const guide = { active: false, x: 0, y: 0, z: 0, distance: 0, /** Clockwise screen angle from straight ahead. */ turn: 0, final: false }
/** Pointer and keyboard input for the throwing games, shared between the DOM layer and the canvas. */
export const aim = { x: 0, y: 0, power: 0, charging: false, release: false }
export const resetAim = () => { aim.x = aim.y = aim.power = 0; aim.charging = aim.release = false }
