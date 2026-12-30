import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent, type ReactNode, type RefObject, type TouchEvent as ReactTouchEvent } from 'react'
import { useGame } from '../state/store'
import { kindOf } from './drive'
import { input, onInputCleared, press } from './input'
import { interact } from './interaction'
import { clamp, joystickVector } from './logic'
import { checkBenchSeat, dismountBicycle, playerPose, playerStatus, setPlayerDance, standUp, togglePlayerDance, usePlayerState } from './state'
import './player.css'

/** Finger travel for full speed, in CSS pixels. */
const REACH = 52
/** Half the drawn base, kept inside the zone so it is never cut off by the screen edge. */
const HALF = 62

const OAT_CENTER_X = 122
const OAT_CENTER_Z = 62
const OAT_DANCE_RADIUS = 16

function Joystick() {
  const zone = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const finger = useRef<{ id: number; x: number; y: number } | null>(null)
  const rimSprint = useRef(false)

  const setSprint = (on: boolean) => {
    if (rimSprint.current === on) return
    rimSprint.current = on
    input.held.run = Math.max(0, input.held.run + (on ? 1 : -1))
    base.current?.toggleAttribute('data-sprint', on)
  }

  const release = () => {
    finger.current = null
    setSprint(false)
    input.stick.x = input.stick.y = 0
    base.current?.style.removeProperty('transform')
    base.current?.removeAttribute('data-active')
    knob.current?.style.removeProperty('transform')
  }
  useEffect(() => {
    const stop = onInputCleared(release)
    return () => {
      stop()
      release()
    }
  }, [])

  const down = (e: PointerEvent) => {
    e.stopPropagation()
    if (finger.current || !zone.current || !base.current) return
    e.preventDefault()
    try { zone.current.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    // The stick appears under the thumb, wherever it lands in the zone.
    const area = zone.current.getBoundingClientRect()
    const rest = base.current.getBoundingClientRect()
    const x = clamp(e.clientX, area.left + HALF, area.right - HALF)
    const y = clamp(e.clientY, area.top + HALF, area.bottom - HALF)
    finger.current = { id: e.pointerId, x, y }
    base.current.style.transform =
      `translate(${x - (rest.left + rest.width / 2)}px, ${y - (rest.top + rest.height / 2)}px)`
    base.current.setAttribute('data-active', '')
    drag(e)
  }
  const drag = (e: PointerEvent) => {
    e.stopPropagation()
    const f = finger.current
    if (!f || f.id !== e.pointerId || !knob.current) return
    const dx = e.clientX - f.x
    const dy = e.clientY - f.y
    const dist = Math.hypot(dx, dy)
    joystickVector(input.stick, dx, dy, REACH)
    // Outer-edge sprint/boost zone: pushing thumb past 92% radius engages sprint smoothly.
    setSprint(dist >= REACH * 0.92)
    const k = Math.min(1, REACH / (dist || 1))
    knob.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`
  }
  const up = (e: PointerEvent) => {
    e.stopPropagation()
    if (finger.current?.id === e.pointerId) release()
  }

  return (
    <div
      ref={zone} className="pl-stick-zone" aria-hidden="true"
      onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}
    >
      <div ref={base} className="pl-stick"><div ref={knob} className="pl-knob" /></div>
    </div>
  )
}

interface PadProps { name: string; className: string; onPress: () => void; pressed?: boolean; disabled?: boolean; children: ReactNode }

/** A press can open a panel under the finger. Drop only that pointer's follow-up click, with auto-cleanup so nothing gets stuck. */
export function dropClick(pointer: number) {
  let active = true
  const clear = () => {
    if (!active) return
    active = false
    window.clearTimeout(timer)
    window.removeEventListener('click', drop, true)
    window.removeEventListener('pointerdown', clear, true)
  }
  const drop = (e: MouseEvent) => {
    const pid = (e as MouseEvent & { pointerId?: number }).pointerId
    if (pid !== undefined && pid !== pointer) return
    e.preventDefault()
    e.stopPropagation()
    clear()
  }
  const timer = window.setTimeout(clear, 420)
  window.addEventListener('click', drop, true)
  window.addEventListener('pointerdown', clear, { capture: true, once: true })
}

/** Shared single-fire debounced tap props: stops bleed to canvas, works cleanly during multi-touch & on iOS/in-app webviews. */
function useTapHandlers(onPress: () => void, disabled = false) {
  const lastFired = useRef(0)
  const fire = () => {
    if (disabled) return
    const now = performance.now()
    if (now - lastFired.current < 220) return
    lastFired.current = now
    onPress()
  }
  return {
    onPointerDown: (e: PointerEvent) => {
      e.stopPropagation()
      if (disabled) return
      e.preventDefault()
      dropClick(e.pointerId)
      fire()
    },
    onTouchStart: (e: ReactTouchEvent) => { e.stopPropagation() },
    onTouchEnd: (e: ReactTouchEvent) => { e.stopPropagation() },
    onClick: (e: ReactMouseEvent) => {
      e.stopPropagation()
      if (disabled) return
      if (e.detail === 0 || performance.now() - lastFired.current > 260) fire()
    },
  }
}

/** Acts on touch-down. Browsers send no click for a second finger, so a click handler alone would fail while walking. */
function Pad({ name, className, onPress, pressed, disabled = false, children }: PadProps) {
  const tap = useTapHandlers(onPress, disabled)
  return (
    <button
      type="button" className={`pl-pad ${className}`} aria-label={name} aria-pressed={pressed} disabled={disabled}
      {...tap}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
    </button>
  )
}

function Pill({
  btnRef,
  label,
  ariaLabel,
  className,
  pressed,
  onPress,
}: {
  btnRef?: RefObject<HTMLButtonElement | null>
  label: string
  ariaLabel: string
  className: string
  pressed?: boolean
  onPress: () => void
}) {
  const tap = useTapHandlers(onPress)
  return (
    <button
      ref={btnRef}
      type="button"
      className={`pl-pill ${className}`}
      aria-label={ariaLabel}
      aria-pressed={pressed}
      {...tap}
    >
      {label}
    </button>
  )
}

function RunToggleButton({ riding, running }: { riding: boolean; running: boolean }) {
  const tap = useTapHandlers(() => {
    const next = !usePlayerState.getState().runLocked
    if (next && playerStatus.dancing) setPlayerDance(false)
    usePlayerState.setState({ runLocked: next })
  })
  return (
    <button
      type="button"
      className="pl-pad pl-run pl-run-toggle"
      aria-label={riding ? (running ? 'Stop sprinting on bicycle' : 'Sprint on bicycle') : (running ? 'Stop running' : 'Run')}
      aria-pressed={running}
      {...tap}
    >
      {riding ? (running ? 'Sprinting' : 'Sprint') : (running ? 'Running' : 'Run')}
    </button>
  )
}

/** Works for as long as the finger stays down. */
function Hold({ name, className, action }: { name: string; className: string; action: 'jump' | 'run' }) {
  const finger = useRef<number | null>(null)
  const letGo = () => {
    if (finger.current !== null) input.held[action] = Math.max(0, input.held[action] - 1)
    finger.current = null
  }
  useEffect(() => { const stop = onInputCleared(() => { finger.current = null }); return () => { stop(); letGo() } }, [])
  return (
    <button
      type="button" className={`pl-pad ${className}`} aria-label={name}
      onPointerDown={(e) => {
        e.stopPropagation()
        e.preventDefault()
        if (finger.current !== null) return
        finger.current = e.pointerId
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
        input.held[action]++
      }}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => { e.stopPropagation(); letGo() }}
      onPointerCancel={(e) => { e.stopPropagation(); letGo() }}
      onLostPointerCapture={letGo}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <span>{name}</span>
    </button>
  )
}

/** On-screen joystick and contextual buttons styled in SSN royal blue & gold. Shows only on touch input. */
export function TouchControls() {
  const touch = usePlayerState((s) => s.touch)
  const blocked = usePlayerState((s) => s.inputBlocked)
  const prompt = usePlayerState((s) => s.prompt)
  const running = usePlayerState((s) => s.runLocked)
  const sitting = usePlayerState((s) => s.sitting)
  const riding = usePlayerState((s) => s.riding !== null)
  const scooter = usePlayerState((s) => s.riding !== null && kindOf(s.riding) === 'scooter')
  const view = useGame((s) => s.view)
  const danceBtnRef = useRef<HTMLButtonElement>(null)
  const sitBtnRef = useRef<HTMLButtonElement>(null)

  // Highlight Dance near OAT DJ Night / while active & highlight Sit near an empty bench without React re-renders.
  useEffect(() => {
    if (!touch || blocked) return
    const sync = () => {
      const dist = Math.hypot(playerPose.position.x - OAT_CENTER_X, playerPose.position.z - OAT_CENTER_Z)
      const nearOat = dist <= OAT_DANCE_RADIUS
      const el = danceBtnRef.current
      if (el) {
        el.toggleAttribute('data-oat', nearOat)
        el.setAttribute('aria-pressed', String(playerStatus.dancing))
        el.textContent = playerStatus.dancing ? 'Stop Dancing' : nearOat ? 'Dance ♪' : 'Dance'
      }
      const sitEl = sitBtnRef.current
      if (sitEl) {
        const near = !sitting && !riding && checkBenchSeat(playerPose.position.x, playerPose.position.y, playerPose.position.z) !== null
        sitEl.toggleAttribute('data-near', near)
        sitEl.textContent = near ? 'Sit' : 'Sit (C)'
      }
    }
    sync()
    const timer = window.setInterval(sync, 200)
    return () => window.clearInterval(timer)
  }, [touch, blocked, sitting, riding])

  if (!touch || blocked) return null
  const nearVehicle = !riding && prompt !== null && (prompt.id.startsWith('bicycle:') || prompt.id.startsWith('ride:'))
  const mountLabel = prompt?.id.startsWith('bicycle:') ? 'Ride Bicycle' : 'Ride Scooter'
  const leaveLabel = sitting ? 'Stand Up' : scooter ? 'Get Off' : 'Get Off'

  return (
    <div className="pl-controls" onContextMenu={(e) => e.preventDefault()}>
      <Joystick />
      <div className="pl-pills">
        {nearVehicle && (
          <Pill
            label={mountLabel}
            ariaLabel={mountLabel}
            className="pl-mount"
            onPress={() => { interact() }}
          />
        )}
        {riding && (
          <Pill
            label={leaveLabel}
            ariaLabel={scooter ? 'Get off scooter' : 'Get off bicycle'}
            className="pl-dismount"
            onPress={dismountBicycle}
          />
        )}
        {sitting && (
          <Pill
            label="Stand Up"
            ariaLabel="Stand up"
            className="pl-dismount"
            onPress={standUp}
          />
        )}
        <Pill
          btnRef={danceBtnRef}
          label="Dance"
          ariaLabel="Toggle dance"
          className="pl-dance"
          pressed={false}
          onPress={() => {
            const next = togglePlayerDance()
            const el = danceBtnRef.current
            if (el) {
              el.setAttribute('aria-pressed', String(next))
              el.textContent = next ? 'Stop Dancing' : el.hasAttribute('data-oat') ? 'Dance ♪' : 'Dance'
            }
          }}
        />
        {!sitting && !riding && (
          <Pill
            btnRef={sitBtnRef}
            label="Sit (C)"
            ariaLabel="Sit on bench or ground"
            className="pl-sit"
            onPress={() => press('sit')}
          />
        )}
      </div>
      <div className="pl-pads">
        <Pad
          name={view === 'first' ? 'Switch to third-person view' : 'Switch to first-person view'}
          className="pl-view" onPress={() => press('view')}
        >
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" />
        </Pad>
        {(sitting || riding) && (
          <Pad name={sitting ? 'Stand up' : scooter ? 'Get off scooter' : 'Get off bicycle'} className="pl-leave" onPress={sitting ? standUp : dismountBicycle}>
            <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
          </Pad>
        )}
        {scooter && <Pad name="Horn" className="pl-horn" onPress={() => press('horn')}><path d="M4 10v4h3l8 4V6L7 10ZM18 9.5a4 4 0 0 1 0 5" /></Pad>}
        {scooter ? (
          <Hold name="Boost" className="pl-run pl-word" action="run" />
        ) : !sitting ? (
          <RunToggleButton riding={riding} running={running} />
        ) : null}
        <Pad name={prompt ? prompt.label : 'Nothing to use here'} className="pl-use" disabled={!prompt} onPress={() => { interact() }}>
          <path d="M9 11.5V5a1.6 1.6 0 0 1 3.2 0v5.2l5 1c1.3.3 2 1.3 1.8 2.6l-.7 4.1A3.6 3.6 0 0 1 14.7 21h-2.5a4 4 0 0 1-3.2-1.6L5.3 14.4c-.8-1.3.8-2.7 2-1.7L9 14" />
        </Pad>
        {scooter ? <Hold name="Drift" className="pl-jump pl-word" action="jump" /> : <Pad name="Jump" className="pl-jump" disabled={sitting || riding} onPress={() => press('jump')}>
          <path d="M12 15.5V4M6.5 9.5L12 4l5.5 5.5M5 20h14" />
        </Pad>}
      </div>
    </div>
  )
}
