import { useEffect, useRef, useState } from 'react'
import { useSave } from '../game/save'
import { openCoffeeModal, useSession } from '../game/session'
import { useLift } from '../world/lift'
import { DISMISS_COOLDOWN_MS, SUPPORT_COOLDOWN_MS, readCoffeeStore, writeCoffeeStore } from './CoffeeSupportModal'

const EXPLORE_TRIGGER_MS = 150_000 // 2.5 minutes of active exploring (NO 3-second arrival popup!)
const LANDMARKS_TRIGGER = 3
const MAX_PER_SESSION = 2

let sessionShown = 0

function canAutoShow(): boolean {
  if (sessionShown >= MAX_PER_SESSION) return false
  const st = readCoffeeStore()
  const now = Date.now()
  if (st.supportedAt && now - st.supportedAt < SUPPORT_COOLDOWN_MS) return false
  if (st.dismissedAt && now - st.dismissedAt < DISMISS_COOLDOWN_MS) return false
  return true
}

/**
 * Gentle, nostalgia-first floating Coffee support nudge.
 * Triggers ONLY after 2.5 min exploring, 3+ landmarks visited, or completing Story Mode / Guided Tour.
 * On desktop/laptop it floats cleanly near the bottom center. On mobile/tablet it sits in the upper
 * collision-free zone clear of the virtual joystick, Run, Jump, Dance, Sit, minimap, and top HUD.
 */
export function CoffeePopupNudge() {
  const [visible, setVisible] = useState(false)
  const panel = useSession((s) => s.panel)
  const talk = useSession((s) => s.talk)
  const mini = useSession((s) => s.mini)
  const tour = useSession((s) => s.tour)
  const card = useSession((s) => s.card)
  const sportHud = useSession((s) => s.sportHud)
  const milestonesDone = useSession((s) => s.milestonesDone)
  const lift = useLift((s) => s.open)
  const outingsCount = useSave((s) => s.outings.length)

  const exploreMs = useRef(0)
  const triggerReady = useRef(false)
  const prevMilestones = useRef(milestonesDone)
  const lastOutings = useRef(outingsCount)
  const blocked = panel !== null || talk !== null || mini !== null || tour !== null || card !== null || lift !== null || sportHud !== null

  // Mark trigger ready when milestones complete (Story Finale / Guided Tour finish).
  useEffect(() => {
    if (milestonesDone > prevMilestones.current) {
      prevMilestones.current = milestonesDone
      triggerReady.current = true
    }
  }, [milestonesDone])

  // Mark trigger ready when player visits 3+ landmarks during session.
  useEffect(() => {
    if (outingsCount >= LANDMARKS_TRIGGER && outingsCount > lastOutings.current) {
      triggerReady.current = true
    }
    lastOutings.current = outingsCount
  }, [outingsCount])

  // Count active exploring time (pauses whenever any modal/tour/panel is open).
  useEffect(() => {
    const id = setInterval(() => {
      const s = useSession.getState()
      const busy = s.panel !== null || s.talk !== null || s.mini !== null || s.tour !== null || s.card !== null || s.sportHud !== null || useLift.getState().open !== null
      if (!busy) exploreMs.current += 2000
      if (exploreMs.current >= EXPLORE_TRIGGER_MS) triggerReady.current = true

      if (!busy && triggerReady.current && canAutoShow()) {
        triggerReady.current = false
        exploreMs.current = 0
        sessionShown += 1
        setVisible(true)
      }
    }, 2000)
    return () => clearInterval(id)
  }, [])

  // Hide immediately if user opens any modal.
  useEffect(() => {
    if (blocked && visible) setVisible(false)
  }, [blocked, visible])

  if (!visible || blocked) return null

  const stop = (e: { stopPropagation: () => void }) => { e.stopPropagation() }

  const dismiss = () => {
    writeCoffeeStore({ dismissedAt: Date.now() })
    setVisible(false)
  }

  return (
    <aside
      className="ssn-coffee-nudge"
      role="complementary"
      aria-label="Support Back at SSN"
      onPointerDown={stop}
      onTouchStart={stop}
      onTouchEnd={stop}
      onClick={stop}
    >
      <div className="ssn-coffee-nudge-head">
        <p>
          Reliving your SSN days? <strong>☕ Grab me a coffee</strong> to keep this free, ad-free campus running.
        </p>
        <button
          type="button"
          className="ssn-coffee-nudge-x"
          aria-label="Dismiss support message"
          onPointerDown={stop}
          onTouchStart={stop}
          onTouchEnd={stop}
          onClick={(e) => { e.stopPropagation(); dismiss() }}
        >
          ×
        </button>
      </div>
      <div className="ssn-coffee-nudge-btns">
        <button
          type="button"
          className="ssn-coffee-nudge-cta"
          onPointerDown={stop}
          onTouchStart={stop}
          onTouchEnd={stop}
          onClick={(e) => { e.stopPropagation(); setVisible(false); openCoffeeModal() }}
        >
          ☕ Grab a Coffee
        </button>
        <button
          type="button"
          className="ssn-coffee-nudge-skip"
          onPointerDown={stop}
          onTouchStart={stop}
          onTouchEnd={stop}
          onClick={(e) => { e.stopPropagation(); dismiss() }}
        >
          Maybe later
        </button>
      </div>
    </aside>
  )
}
