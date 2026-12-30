import { useEffect, useRef, useState } from 'react'
import { kindOf, ride, usePlayerState } from '../../player'
import { LAP } from '../data/rides'
import { shouts, stunt, useStunt } from '../gigs/live'
import { lapTime } from '../gigs/rules'
import { again, endRun, exitCampusDash, run, useRun } from '../gigs/run'
import { useSave } from '../save'
import { show, useSession } from '../session'

const MEDALS = ['Gold', 'Silver', 'Bronze']
const RESULT_SECONDS = 14, HINT_SECONDS = 12

/** Runs every frame outside React for HUD numbers that change continuously. */
function useTick(tick: () => void) {
  const now = useRef(tick)
  now.current = tick
  useEffect(() => {
    let raf = 0
    const go = () => { raf = requestAnimationFrame(go); now.current() }
    raf = requestAnimationFrame(go)
    return () => cancelAnimationFrame(raf)
  }, [])
}

function Dash() {
  const speed = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null), line = useRef<HTMLParagraphElement>(null), last = useRef('')
  useTick(() => {
    const kmh = String(Math.round(ride.speed * 3.6))
    if (speed.current && speed.current.textContent !== kmh) speed.current.textContent = kmh
    if (bar.current) {
      bar.current.style.transform = `scaleX(${ride.nitro})`
      bar.current.toggleAttribute('data-hot', ride.boosting)
    }
    const { points, times } = stunt.combo, text = points ? `${stunt.label}  ${Math.round(points)}${times > 1 ? ` x${times}` : ''}` : ''
    if (line.current && text !== last.current) {
      line.current.textContent = last.current = text
      line.current.hidden = !text
    }
  })
  return (
    <>
      <p ref={line} className="ssn-stunt" hidden />
      <div className="ssn-dash" aria-hidden="true">
        <p><b ref={speed}>0</b> km/h</p>
        <div className="ssn-boost"><i ref={bar} /></div>
        <small>Boost</small>
      </div>
    </>
  )
}

function Lap() {
  const gate = useRun((s) => s.gate), clock = useRef<HTMLElement>(null), snacks = useRef<HTMLElement>(null)
  useTick(() => {
    const t = lapTime(run.time), n = String(run.picked.size)
    if (clock.current && clock.current.textContent !== t) clock.current.textContent = t
    if (snacks.current && snacks.current.textContent !== n) snacks.current.textContent = n
  })
  return (
    <div className="ssn-lap">
      <b ref={clock}>0:00.0</b>
      <span>Ring {gate + 1} of {LAP.gates.length}</span>
      <span><i ref={snacks} /> of {LAP.samosas.length} puffs</span>
    </div>
  )
}

function Result() {
  const result = useRun((s) => s.result), touch = usePlayerState((s) => s.touch)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === 'Enter' && !e.repeat && !(e.target as HTMLElement).closest?.('button')) { e.preventDefault(); again() } }
    addEventListener('keydown', key)
    const id = setTimeout(endRun, RESULT_SECONDS * 1000)
    return () => { removeEventListener('keydown', key); clearTimeout(id) }
  }, [])
  useEffect(() => {
    if (result) useSession.setState({ lastDash: { time: result.time, puffs: result.samosas } })
  }, [result])
  if (!result) return null
  const { medal, time, rupees, samosas: puffs, best } = result, next = medal < 0 ? LAP.medals.length - 1 : medal - 1
  return (
    <section className="ssn-won" role="status" data-medal={medal}>
      <h2>{medal < 0 ? 'Missed the bell!' : 'Made the 8:00 AM bell!'}</h2>
      <p><b>{lapTime(time)}</b> {medal < 0 ? 'No medal this time' : `${MEDALS[medal]} medal`}{best && ', your best yet'}</p>
      <p>₹{rupees} earned, {puffs} puffs &amp; chai. {next >= 0 && `Beat ${LAP.medals[next]} s for ${MEDALS[next].toLowerCase()}.`}</p>
      <div>
        <button type="button" className="ssn-btn ssn-strong" onClick={again}>Play Again{!touch && <kbd>Enter</kbd>}</button>
        <button type="button" className="ssn-btn" onClick={() => show('leaderboard')}>Leaderboard</button>
        <button type="button" className="ssn-btn" onClick={exitCampusDash}>Back to Campus</button>
      </div>
    </section>
  )
}

function Hint() {
  const touch = usePlayerState((s) => s.touch), [on, setOn] = useState(true)
  useEffect(() => { const id = setTimeout(() => setOn(false), HINT_SECONDS * 1000); return () => clearTimeout(id) }, [])
  if (!on || touch) return null
  return <p className="ssn-ridehint"><span><kbd>W</kbd> Go</span><span><kbd>Shift</kbd> Boost</span><span><kbd>Space</kbd> Drift</span><span><kbd>H</kbd> Horn</span><span><kbd>Q</kbd> / <kbd>Esc</kbd> Exit</span></p>
}

function Banked() {
  const { id, score, rupees } = useStunt(), [shown, setShown] = useState(0)
  useEffect(() => {
    if (!id) return
    setShown(id)
    const t = setTimeout(() => setShown(0), 1700)
    return () => clearTimeout(t)
  }, [id])
  if (!shown || shown !== id) return null
  return <p key={id} className="ssn-banked" data-lost={score < 0 || undefined}>{score < 0 ? 'Wipeout! Stunt lost' : `${score} points, ₹${rupees}`}</p>
}

function Shouts() {
  const nodes = useRef<(HTMLSpanElement | null)[]>([])
  useTick(() => shouts.forEach((s, i) => {
    const n = nodes.current[i]
    if (!n) return
    n.hidden = !s.on
    if (!s.on) return
    if (n.textContent !== s.text) n.textContent = s.text
    n.style.transform = `translate(${s.sx.toFixed(1)}px, ${s.sy.toFixed(1)}px) translate(-50%, -100%)`
  }))
  return <div aria-hidden="true">{shouts.map((_, i) => <span key={i} ref={(n) => { nodes.current[i] = n }} className="ssn-shout" hidden />)}</div>
}

/** Always-visible, safe-area-aware Exit Dash button bound to Q / Escape when riding or racing. */
function ExitDashButton() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== 'KeyQ' && e.code !== 'Escape')) return
      const s = useSession.getState()
      if (s.panel !== null || s.talk !== null || s.mini !== null || s.tour !== null || s.card !== null || s.sportHud !== null) return
      e.preventDefault()
      exitCampusDash()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
  return (
    <button
      type="button"
      className="ssn-exit-dash"
      aria-label="Exit Campus Dash"
      onPointerDown={(e) => { e.stopPropagation() }}
      onTouchStart={(e) => { e.stopPropagation() }}
      onTouchEnd={(e) => { e.stopPropagation() }}
      onClick={(e) => { e.stopPropagation(); exitCampusDash() }}
    >
      ✕ Exit Dash
    </button>
  )
}

/** Everything on screen for Campus Dash scooters. */
export function Ride() {
  const scooter = usePlayerState((s) => s.riding !== null && kindOf(s.riding) === 'scooter'), phase = useRun((s) => s.phase)
  const active = scooter || phase === 'on'
  return (
    <div className="ssn-ride">
      <Shouts />
      {active && <ExitDashButton />}
      {scooter && <Dash />}
      {scooter && phase !== 'won' && <Hint />}
      {phase === 'on' && <Lap />}
      <Banked />
      {phase === 'won' && <Result />}
    </div>
  )
}
/** Pocket money earned from stunts & Campus Dash. */
export function Purse() {
  const rupees = useSave((s) => s.rupees)
  return rupees ? <p className="ssn-purse" aria-label={`${rupees} rupees`}>₹{rupees}</p> : null
}
