import { useEffect, useRef, useState } from 'react'
import { uiChime } from '../../env'
import { kindOf, playerPose, usePlayerState } from '../../player'
import { checkBenchSeat } from '../../player/state'
import { useGame } from '../../state/store'
import { questById } from '../data/quests'
import { currentStep, distanceText, levelFor } from '../rules'
import { useSave } from '../save'
import { LAP } from '../data/rides'
import { endRun, useRun } from '../gigs/run'
import { Purse } from './Ride'
import { guide, show, useSession } from '../session'
import { MiniMap } from './MiniMap'
import { whereAt } from './mapArt'
import { Guess, Icon } from './parts'

const QUICK_TIMES = [
  { id: 'morning', label: 'Morning', title: '8:00 AM Morning Rush', hour: 8, weather: 'clear', fest: false },
  { id: 'golden', label: 'Golden', title: '5:30 PM Golden Hour & Mech Cricket', hour: 17.5, weather: 'clear', fest: false },
  { id: 'night', label: 'Night', title: '9:00 PM Clock Tower Night & Instincts', hour: 21, weather: 'clear', fest: true },
] as const

/** SSN campus direction sign: the arrow rotates toward the active goal. */
function Sign() {
  const following = useSave((s) => s.following), progress = useGame((s) => s.questStep), leadNote = useSession((s) => s.leadNote), cooling = useSession((s) => s.cooling)
  const arrow = useRef<HTMLSpanElement>(null), far = useRef<HTMLSpanElement>(null)
  const quest = following ? questById(following) : undefined, step = quest ? currentStep(quest, progress) : null
  const points = useSave((s) => (step?.on === 'have:clanPoints' ? `${Math.min(s.clanPoints, step.need!)} of ${step.need}` : step?.on === 'have:metres' ? `${distanceText(s.metres)} of 100 km`
    : step?.on === 'have:tokens' ? `${s.tokens.length} of 3` : step?.on === 'have:laundryHours' && s.laundryAt !== null ? `${Math.min(3, s.clock - s.laundryAt).toFixed(1)} of 3 hours` : ''))
  useEffect(() => {
    let raf = 0, shown = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!arrow.current || !far.current) return
      const { x, z } = playerPose.position, bearing = Math.atan2(-(guide.x - x), -(guide.z - z))
      arrow.current.style.transform = guide.active ? `rotate(${playerPose.cameraYaw - bearing}rad)` : ''
      const text = !guide.active ? '' : guide.distance < 2.5 ? 'here' : `${Math.round(guide.distance)} m`
      if (text !== shown) far.current.textContent = shown = text
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const lap = useRun((s) => (s.phase === 'on' ? s.gate : -1))
  if (lap >= 0) return (
    <button type="button" className="ssn-sign" onClick={endRun} aria-label={`${LAP.title}, ring ${lap + 1} of ${LAP.gates.length}. Stop the dash.`}>
      <span className="ssn-sign-arrow"><span ref={arrow}><Icon name="arrow" /></span><span ref={far} className="ssn-sign-far" /></span>
      <span className="ssn-sign-text" key="lap"><small>{LAP.title}</small><strong>Ride through the next ring</strong><em>Press here to stop</em></span>
    </button>
  )

  const due = cooling !== null ? (cooling > 0 ? `Hot for ${cooling} s` : 'Gone cold. Deliver it anyway') : ''
  return (
    <button type="button" className="ssn-sign" data-idle={!step || undefined} onClick={() => show(step ? 'journal' : 'explore')} aria-label={step ? `Current goal: ${step.text}. ${leadNote} ${due} Open the journal.` : 'No goal picked. Open Explore SSN.'}>
      <span className="ssn-sign-arrow" data-off={!step?.spot || undefined}><span ref={arrow}><Icon name={step?.spot ? 'arrow' : 'walk'} /></span><span ref={far} className="ssn-sign-far" /></span>
      <span className="ssn-sign-text" key={step?.id ?? 'none'}>
        <small>{quest && step ? quest.title : 'Free roam'}</small>
        <strong>{step ? step.text : 'Wander, or revisit an SSN memory'}</strong>
        {(leadNote || due || points) && <em>{[leadNote, points, due].filter(Boolean).join(' · ')}</em>}
      </span>
    </button>
  )
}

/** Current location label, refreshed twice a second, with shortcut to Explore SSN. */
function Place() {
  const [now, setNow] = useState({ where: '', guess: false }), touch = usePlayerState((s) => s.touch)
  useEffect(() => {
    const read = () => {
      const { x, y, z } = playerPose.position, { name: where, guess } = whereAt(x, y, z)
      setNow((n) => (n.where === where && n.guess === guess ? n : { where, guess }))
    }
    read()
    const id = setInterval(read, 500)
    return () => clearInterval(id)
  }, [])
  return (
    <button type="button" className="ssn-place" onClick={() => show('explore')} aria-label={`You are at ${now.where}${now.guess ? ', approximate alumni layout' : ''}. Open Explore SSN.`}>
      <b>{now.where}</b>{now.guess && <Guess />}<span>Explore campus{!touch && <kbd>X</kbd>}</span>
    </button>
  )
}

/** Compact 3-preset quick toggle for flipping Morning -> Golden Hour -> Clock Tower Night right on the HUD. */
function QuickTime() {
  const hour = useGame((s) => s.hour)
  const setHour = useGame((s) => s.setHour)
  const setGame = useGame((s) => s.set)
  const fest = useSave((s) => s.fest)
  const put = useSave((s) => s.put)
  const active = hour >= 19 || hour < 5 ? 'night' : hour >= 15.5 ? 'golden' : 'morning'
  return (
    <div className="ssn-quicktime" role="group" aria-label="Quick time of day">
      {QUICK_TIMES.map((t) => {
        const on = active === t.id && (t.id !== 'night' || fest)
        return (
          <button
            key={t.id}
            type="button"
            data-on={on || undefined}
            aria-pressed={on}
            title={t.title}
            onClick={() => { setHour(t.hour); setGame({ weather: t.weather }); put({ fest: t.fest }) }}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

function Prompt() {
  const prompt = usePlayerState((s) => s.prompt), touch = usePlayerState((s) => s.touch), sitting = usePlayerState((s) => s.sitting), ride = usePlayerState((s) => s.riding), riding = ride !== null
  const [nearBench, setNearBench] = useState(false)
  useEffect(() => {
    if (sitting || riding || prompt) { setNearBench(false); return }
    const check = () => setNearBench(checkBenchSeat(playerPose.position.x, playerPose.position.y, playerPose.position.z) !== null)
    check()
    const id = setInterval(check, 200)
    return () => clearInterval(id)
  }, [sitting, riding, prompt])
  const showBench = !prompt && !sitting && !riding && nearBench
  const text = prompt?.label ?? (sitting ? (touch ? 'Sitting — tap Stand or move' : 'C, Space, or move to stand up') : showBench ? (touch ? 'Tap Sit to relax' : 'Press C to Sit') : riding && kindOf(ride) === 'bicycle' && !touch ? 'Get off the bicycle' : null)
  if (!text) return null
  const key = prompt ? 'E' : showBench ? 'C' : riding ? 'B' : null
  return <p className="ssn-prompt" data-touch={touch || undefined}>{!touch && key && <kbd>{key}</kbd>}{text}</p>
}

let left = -1
/** Notes which button the keyboard was on before a panel replaced the HUD. */
export function keepPlace() {
  left = [...document.querySelectorAll('.ssn-hud button')].findIndex((b) => b === document.activeElement && b.matches(':focus-visible'))
}

export function Hud() {
  const root = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [narrow, setNarrow] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 640 : false))
  useEffect(() => {
    const q = matchMedia('(max-width: 639px)')
    const on = () => {
      setNarrow(q.matches)
      if (!q.matches) setMenuOpen(false)
    }
    on()
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])
  useEffect(() => {
    if (left >= 0) root.current?.querySelectorAll('button')[left]?.focus({ preventScroll: true })
    left = -1
  }, [])
  const xp = useGame((s) => s.xp), muted = useGame((s) => s.muted), setGame = useGame((s) => s.set), level = levelFor(xp), touch = usePlayerState((s) => s.touch), short = useShort()
  const size = short ? 80 : narrow ? 88 : 108
  return (
    <div ref={root} className="ssn-hud" onClickCapture={keepPlace}>
      <div
        className="ssn-left"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <Sign /><Place />
      </div>
      <div
        className="ssn-right"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <button type="button" className="ssn-mini" onClick={() => show('map')} aria-label="Open the map"><MiniMap size={size} />{!touch && <kbd>M</kbd>}</button>
        <QuickTime />
        {narrow && (
          <button
            type="button"
            className="ssn-key ssn-menu-toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close campus menu' : 'Open campus menu'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span aria-hidden="true">{menuOpen ? '×' : '⋯'}</span>
          </button>
        )}
        {(!narrow || menuOpen) && (
          <div className="ssn-keys" data-drawer={narrow ? '1' : undefined}>
            <button type="button" className="ssn-key ssn-key-coffee" onClick={() => { setMenuOpen(false); show('coffee') }} aria-label="Grab me a coffee" title="Grab me a coffee ☕"><span aria-hidden="true">☕</span></button>
            <button type="button" className="ssn-key" onClick={() => { const next = !muted; setGame({ muted: next }); if (!next) uiChime('tap') }} data-muted={muted || undefined} aria-pressed={muted} aria-label={muted ? 'Unmute sound' : 'Mute sound'} title={muted ? 'Unmute' : 'Mute'}><Icon name={muted ? 'mute' : 'sound'} /></button>
            <button type="button" className="ssn-key" onClick={() => { setMenuOpen(false); show('journal') }} aria-label={`Journal. Level ${level.number}, ${level.name}`} style={{ '--p': level.progress } as React.CSSProperties}><Icon name="journal" /><b>{level.number}</b></button>
            <button type="button" className="ssn-key" onClick={() => { setMenuOpen(false); show('options') }} aria-label="Options"><Icon name="options" /></button>
          </div>
        )}
        <Purse />
      </div>
      <Prompt />
    </div>
  )
}
export function useShort() {
  const [short, setShort] = useState(() => matchMedia('(max-height: 480px)').matches)
  useEffect(() => {
    const q = matchMedia('(max-height: 480px)'), on = () => setShort(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])
  return short
}
