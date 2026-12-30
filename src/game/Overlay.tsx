import { useEffect, useState } from 'react'
import { useBlockInput, usePlayerState } from '../player'
import { useLoading } from '../state/loading'
import { useLift } from '../world/lift'
import { closeCoffeeModal, show, useSession } from './session'
import { CoffeePopupNudge } from '../components/CoffeePopupNudge'
import { CoffeeSupportModal } from '../components/CoffeeSupportModal'
import { GuestbookPanel, LeaderboardPanel } from './ui/Community'
import { Explore } from './ui/Explore'
import { Hud, keepPlace } from './ui/Hud'
import { IdCardFlash } from './ui/IdCardFlash'
import { Journal } from './ui/Journal'
import { MapPanel } from './ui/MapPanel'
import { MessMenu } from './ui/MessMenu'
import { SnacksMenu } from './ui/SnacksMenu'
import { MiniLayer } from './ui/Minis'
import { NpcTags } from './ui/NpcTags'
import { Options } from './ui/Options'
import { Card, Finale, LiftMenu, Opening, OrderPanel, RestPanel, Toasts } from './ui/Small'
import { SportHud } from './ui/SportHud'
import { Ride } from './ui/Ride'
import { Start } from './ui/Start'
import { TalkBox } from './ui/Talk'
import { TourBar } from './ui/Tour'
import '../ui/game.css'

const PANELS = { start: Start, explore: Explore, journal: Journal, map: MapPanel, options: Options, order: OrderPanel, rest: RestPanel, finale: Finale, guestbook: GuestbookPanel, leaderboard: LeaderboardPanel, mess: MessMenu, snacks: SnacksMenu } as const

const KEYS: Partial<Record<string, 'explore' | 'journal' | 'map' | 'options'>> = { KeyX: 'explore', KeyJ: 'journal', KeyM: 'map', KeyO: 'options' }
/** X, M, J and O open their panel, swap between panels, and close it again. */
function usePanelKeys() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const to = KEYS[e.code]
      if (!to || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const s = useSession.getState(), swap = s.panel === 'explore' || s.panel === 'journal' || s.panel === 'map' || s.panel === 'options' || s.panel === 'guestbook' || s.panel === 'leaderboard' || s.panel === 'coffee'
      if (s.card || (!swap && usePlayerState.getState().inputBlocked)) return
      e.preventDefault()
      if (!swap) keepPlace()
      show(s.panel === to ? null : to)
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
}

/** Shown when the visitor clicks in before the campus geometry finishes loading. */
function Arriving() {
  const part = useLoading((s) => (s.total ? s.done / s.total : 0))
  const ready = useLoading((s) => s.ready)
  return (
    <div
      className="ssn-arriving"
      role="status"
      aria-live="polite"
      style={{
        opacity: ready ? 0 : 1,
        transition: 'opacity 360ms ease',
        pointerEvents: ready ? 'none' : 'auto',
      }}
    >
      <strong>Opening the OMR Main Gate...</strong>
      <div className="ssn-meter">
        <i style={{ transform: `scaleX(${Math.max(0.04, part)})`, transition: 'transform 220ms ease-out' }} />
      </div>
    </div>
  )
}

/** Everything the game draws over the view. Pair it with the default export of './Game'. */
export function Overlay() {
  const panel = useSession((s) => s.panel), talk = useSession((s) => s.talk), mini = useSession((s) => s.mini), tour = useSession((s) => s.tour), card = useSession((s) => s.card), spoken = useSession((s) => s.spoken), opening = useSession((s) => s.opening)
  const lift = useLift((s) => s.open), busy = panel !== null || talk !== null || mini !== null || tour !== null || card !== null || lift !== null
  const ready = useLoading((s) => s.ready)
  const [showArriving, setShowArriving] = useState(!ready)
  useEffect(() => {
    if (!ready) { setShowArriving(true); return }
    const id = window.setTimeout(() => setShowArriving(false), 380)
    return () => clearTimeout(id)
  }, [ready])
  useBlockInput(busy || !ready)
  usePanelKeys()
  const Open = panel && panel !== 'coffee' && !card ? PANELS[panel] : null
  return (
    <div className="ssn-ui">
      {!busy && ready && <Hud />}
      {!busy && ready && <NpcTags />}
      {!busy && ready && <Ride />}
      {showArriving && panel !== 'start' && <Arriving />}
      {tour !== null && <TourBar key="tour" stop={tour} />}
      {Open && <Open />}
      {panel === 'coffee' && !card && <CoffeeSupportModal onClose={closeCoffeeModal} />}
      {talk && !card && <TalkBox key={talk.lines[0]} talk={talk} />}
      {mini && !card && <MiniLayer key={`${mini.id}-${mini.phase}`} mini={mini} />}
      {lift && <LiftMenu building={lift} />}
      {panel !== 'start' && <Toasts />}
      {opening && !card && panel === null && tour === null && <Opening name={opening} />}
      {card && <Card {...card} />}
      <SportHud />
      <IdCardFlash />
      <CoffeePopupNudge />
      <p className="ssn-sr" role="status">{spoken}</p>
    </div>
  )
}
