import { useEffect, useMemo, useRef, useState } from 'react'
import { uiChime } from '../../env'
import { usePlayerState } from '../../player'
import { closeMini, endMini, openMini, patchMini } from '../director'
import { LEFT, DOWN, RIGHT, SIZE, UP, describe, joints, makePanel } from '../mini/jali'
import { QUESTIONS, makeQuiz } from '../mini/quiz'
import { BAND, GOAL, LINE, LIVES, MAX, serve, stepRally, swing } from '../mini/rally'
import { RINGS, SHOTS } from '../scene/ballistics'
import type { MiniId } from '../rules'
import { aim, resetAim, useSession, type MiniState } from '../session'
import { Icon, Modal, Panel } from './parts'

const INFO: Record<MiniId, { title: string; goal: number; max: number; touch: string; keys: string; about: string }> = {
  ring: {
    title: 'Instincts ring toss',
    goal: 3,
    max: RINGS,
    about: 'Six rings. Three on bottles wins.',
    touch: 'Slide a finger to aim. Hold to set the distance, then let go. The dark ring shows where it will land.',
    keys: 'Move the mouse to aim, hold the button for distance, let go to throw. Or use the arrow keys and hold Space.',
  },
  hoops: {
    title: 'Basketball free throws',
    goal: 4,
    max: SHOTS,
    about: 'Eight shots. Four baskets wins.',
    touch: 'Slide to face the hoop. Hold to charge, and let go near the mark in the middle of the bar.',
    keys: 'Move the mouse to face the hoop, hold the button to charge, let go near the mark. Or use the arrow keys and hold Space.',
  },
  rally: {
    title: 'Table tennis',
    goal: GOAL,
    max: MAX,
    about: 'Three lives. Twelve shots beats Sundal.',
    touch: 'Tap when the ball is over the gold band.',
    keys: 'Press Space when the ball is over the gold band.',
  },
  jali: {
    title: 'SSN Crest Tile Puzzle',
    goal: 1,
    max: 1,
    about: 'Align every crest line with its neighbour, and keep none running into the frame.',
    touch: 'Tap a crest tile to turn it.',
    keys: 'Click a crest tile to turn it, or use Tab and Enter.',
  },
  quiz: {
    title: 'SSN Trivia Quiz',
    goal: 4,
    max: QUESTIONS,
    about: 'Five questions about Kalavakkam, OMR, and campus lore. Four right to pass.',
    touch: 'Pick your best answer from alumni memory.',
    keys: 'Pick your best answer from alumni memory.',
  },
}

function Ready({ mini }: { mini: MiniState }) {
  const touch = usePlayerState((s) => s.touch), i = INFO[mini.id]
  return (
    <Modal label={i.title} onClose={closeMini} className="ssn-sheet">
      <h2>{i.title}</h2>
      <p className="ssn-big">{i.about}</p>
      <p>{touch ? i.touch : i.keys}</p>
      {mini.id === 'ring' && !mini.night && <p className="ssn-hint">Practice round. The Instincts night stall lights up after dark.</p>}
      <div className="ssn-replies">
        <button type="button" data-strong data-first onClick={() => patchMini({ phase: 'play', score: 0, left: i.max, message: '' })}>Start</button>
        <button type="button" onClick={closeMini}>Not now</button>
      </div>
    </Modal>
  )
}
function Over({ mini }: { mini: MiniState }) {
  const i = INFO[mini.id], won = mini.score >= i.goal
  return (
    <Modal label={`${i.title}: result`} onClose={closeMini} className="ssn-sheet">
      <h2>{won ? 'Semma! You did it' : 'Close one'}</h2>
      <p className="ssn-score">{mini.id === 'jali' ? 'Every tile aligns' : `${mini.score}${mini.id === 'rally' ? ' shots' : ` of ${i.max}`}`}</p>
      <p>{won ? 'Points added for your river house too.' : `You need ${i.goal}. Have another go whenever you like.`}</p>
      <div className="ssn-replies">
        <button type="button" data-strong={!won || undefined} data-first={!won || undefined} onClick={() => openMini(mini.id)}>{won ? 'Play again' : 'Try again'}</button>
        <button type="button" data-strong={won || undefined} data-first={won || undefined} onClick={closeMini}>Done</button>
      </div>
    </Modal>
  )
}

/** Aim and power for the throwing games (Ring toss & Basketball free throws). */
function ThrowPad({ mini }: { mini: MiniState }) {
  const pad = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), touch = usePlayerState((s) => s.touch), i = INFO[mini.id]
  useEffect(() => {
    resetAim()
    const el = pad.current!, held = new Set<string>()
    el.focus({ preventScroll: true })
    let raf = 0, then = performance.now(), finger: { id: number; x: number } | null = null, lastX = NaN
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - then) / 1000)
      then = now
      const turn = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0)
      if (turn) aim.x = Math.max(-1, Math.min(1, aim.x + turn * dt * 0.9))
      if (bar.current) bar.current.style.transform = `scaleX(${aim.power})`
    }
    raf = requestAnimationFrame(tick)
    const nudge = (dx: number, k: number) => { aim.x = Math.max(-1, Math.min(1, aim.x + (dx / Math.max(320, innerWidth)) * k)) }
    const charge = () => { aim.charging = true; aim.release = false }, loose = () => { if (aim.charging) { aim.charging = false; aim.release = true } }
    const down = (e: PointerEvent) => { if (finger || (e.target as HTMLElement).closest('button')) return; e.preventDefault(); el.setPointerCapture(e.pointerId); finger = { id: e.pointerId, x: e.clientX }; charge() }
    const move = (e: PointerEvent) => {
      if (finger?.id === e.pointerId) { nudge(e.clientX - finger.x, 2); finger.x = e.clientX } else if (e.pointerType === 'mouse' && !finger) { if (Number.isFinite(lastX)) nudge(e.clientX - lastX, 2) }
      lastX = e.clientX
    }
    const up = (e: PointerEvent) => { if (finger?.id === e.pointerId) { finger = null; loose() } }
    const key = (e: KeyboardEvent) => {
      if (e.type === 'keydown' && e.key === 'Escape') return leave()
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); if (e.type === 'keyup') loose(); else if (!e.repeat) charge() }
      if (/^(Arrow(Left|Right)|KeyA|KeyD)$/.test(e.code)) { e.preventDefault(); if (e.type === 'keydown') held.add(e.code); else held.delete(e.code) }
    }
    const drop = () => { held.clear(); finger = null; aim.charging = aim.release = false }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', drop)
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', drop)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', drop)
      removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', drop)
      resetAim()
    }
  }, [])
  return (
    <div ref={pad} className="ssn-throw" tabIndex={0} role="application" aria-label={`${i.title}. ${i.keys}`}>
      <div className="ssn-throw-top">
        <p><b>{mini.score}</b> {mini.id === 'ring' ? 'on bottles' : 'in'}<span>{mini.left} left</span></p>
        <p role="status">{mini.message || (touch ? 'Hold, then let go' : 'Hold and let go, or hold Space')}</p>
        <button type="button" className="ssn-close" onClick={leave} aria-label={`Leave ${i.title.toLowerCase()}`}><Icon name="close" /></button>
      </div>
      <div className="ssn-power" data-mark={mini.id === 'hoops' || undefined} aria-hidden="true"><i ref={bar} /></div>
    </div>
  )
}

function RallyGame({ mini }: { mini: MiniState }) {
  const canvas = useRef<HTMLCanvasElement>(null), game = useMemo(serve, []), [lives, setLives] = useState(LIVES), [said, setSaid] = useState('Ready? Sundal serves at Indoor Stadium.'), hit = useRef(() => {})
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!, dpr = Math.min(2, devicePixelRatio || 1)
    const W = c.clientWidth, H = c.clientHeight
    c.width = W * dpr
    c.height = H * dpr
    let raf = 0, then = performance.now() + 700, swingAt = -9, flash = -9, good = false, done = false
    const finish = () => { if (!done) { done = true; setTimeout(() => endMini(game.hits, MAX), 500) } }
    hit.current = () => {
      swingAt = performance.now()
      const before = game.lives, ok = swing(game)
      if (ok) {
        uiChime('collect'); good = true; flash = swingAt; patchMini({ score: game.hits })
        setSaid(game.hits === GOAL ? 'Twelve! Sundal applauds that smash.' : game.hits % 4 === 0 ? 'Clean return!' : 'Nice shot.')
      } else if (game.lives < before) {
        good = false; flash = swingAt; setLives(game.lives); setSaid('Too early. Wait for the gold band.')
      }
      if (game.over) finish()
    }
    const pad = 26, X = (t: number) => pad + t * (W - pad * 2)
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      const dt = Math.min(0.05, Math.max(0, (now - then) / 1000))
      if (now > then) then = now
      if (dt > 0) {
        const what = stepRally(game, dt, () => Math.random() * 1.2 - 0.6)
        if (what === 'back') uiChime('tap')
        if (what === 'lost') { setLives(game.lives); setSaid('Missed. Fresh serve.'); good = false; flash = now }
        if (game.over) finish()
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.fillStyle = '#c8a97a'; g.fillRect(0, 0, W, H)
      g.fillStyle = 'rgba(18,28,46,.09)'
      for (let x = 0; x < W; x += 34) g.fillRect(x, 0, 1.5, H)
      const top = H * 0.2, tall = H * 0.6
      g.fillStyle = 'rgba(7,40,99,.28)'; g.fillRect(X(0) + 5, top + 8, X(1) - X(0), tall)
      g.fillStyle = '#0b3d91'; g.fillRect(X(0), top, X(1) - X(0), tall)
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(X(0) + 1.5, top + 1.5, X(1) - X(0) - 3, tall - 3)
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), H / 2); g.lineTo(X(1), H / 2); g.stroke()
      const bx0 = X(LINE - BAND), bw = X(LINE + BAND) - bx0
      g.fillStyle = now - flash < 220 ? (good ? 'rgba(140,214,132,.95)' : 'rgba(244,241,234,.75)') : 'rgba(217,155,38,.9)'
      g.fillRect(bx0, top + 3, bw, tall - 6)
      g.fillStyle = '#ffffff'; g.fillRect(X(0.5) - 2, top - 7, 4, tall + 14)
      const t = game.x, y = H / 2 + game.lane * tall * 0.36 * (game.dir < 0 ? 1 - Math.max(0, t) * 0.4 : 1), arc = Math.abs(Math.sin(t * Math.PI * 2)) * 15
      const bat = (x: number, by: number, color: string, tilt: number) => { g.save(); g.translate(x, by); g.rotate(tilt); g.fillStyle = '#7d502e'; g.fillRect(-3, 12, 6, 15); g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, 13, 15, 0, 0, 7); g.fill(); g.restore() }
      bat(X(1) + 9, y, '#121c2e', 0.2)
      const s = Math.max(0, 1 - (now - swingAt) / 160)
      bat(X(LINE) - 26 + s * 18, y + 4, '#a5523f', -0.5 + s)
      g.fillStyle = 'rgba(10,20,30,.35)'; g.beginPath(); g.ellipse(X(t) + 3, y + 5, 6, 4, 0, 0, 7); g.fill()
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X(t), y - arc, 7, 0, 7); g.fill()
    }
    raf = requestAnimationFrame(draw)
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); hit.current() } }
    addEventListener('keydown', key)
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key) }
  }, [game])
  return (
    <Panel title="Table tennis" onClose={leave} className="ssn-rally" aside={<span className="ssn-level">{'●'.repeat(lives)}{'○'.repeat(LIVES - lives)}<span className="ssn-sr">{lives} lives left</span></span>}>
      <p className="ssn-say" role="status"><b>{mini.score}</b> {said}</p>
      <canvas ref={canvas} onPointerDown={(e) => { e.preventDefault(); hit.current() }} role="img" aria-label="Table from above. The ball travels from Sundal on the right to the gold band on the left." />
      <button type="button" className="ssn-btn ssn-strong" data-first onPointerDown={(e) => { e.preventDefault(); hit.current() }} onClick={(e) => { if (e.detail === 0) hit.current() }}>Hit</button>
    </Panel>
  )
}

const ARM: [number, string][] = [[UP, 'M50 50V0'], [RIGHT, 'M50 50H100'], [DOWN, 'M50 50V100'], [LEFT, 'M50 50H0']]
function CrestTileGame() {
  const [stones, setStones] = useState(() => makePanel(Math.random)), { broken, bad } = joints(stones), solved = broken === 0
  useEffect(() => {
    if (!solved) return
    patchMini({ score: 1 })
    uiChime('success')
    const id = setTimeout(() => endMini(1, 1), 1300)
    return () => clearTimeout(id)
  }, [solved])
  const turn = (i: number) => { if (solved) return; uiChime('tap'); setStones(stones.map((s, k) => (k === i ? { ...s, turns: s.turns + 1 } : s))) }
  return (
    <Panel title="SSN Crest Tile Puzzle" onClose={leave} className="ssn-jaligame">
      <p className="ssn-say" role="status">{solved ? 'Spot on. Every crest line connects.' : `${broken} joints still unaligned`}</p>
      <div className="ssn-stones" data-solved={solved || undefined} style={{ gridTemplateColumns: `repeat(${SIZE}, 1fr)` }}>
        {stones.map((s, i) => (
          <button key={i} type="button" data-first={i === 0 || undefined} data-bad={bad[i] || undefined} onClick={() => turn(i)} aria-label={`Row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}, ${describe(s)}${bad[i] ? ', does not match' : ''}. Turn it.`}>
            <svg viewBox="0 0 100 100" style={{ transform: `rotate(${s.turns * 90}deg)` }} aria-hidden="true">
              {ARM.filter(([b]) => s.base & b).map(([b, d]) => <path key={b} d={d} />)}
              <path className="ssn-core" d="M50 24 58 42 76 50 58 58 50 76 42 58 24 50 42 42Z" />
            </svg>
          </button>
        ))}
      </div>
      <p className="ssn-hint">Lighter tiles still have a crest line that stops short.</p>
    </Panel>
  )
}

function QuizGame({ mini: { score } }: { mini: MiniState }) {
  const quiz = useMemo(() => makeQuiz(Math.random), []), [n, setN] = useState(0), [picked, setPicked] = useState<number | null>(null), q = quiz[n], answers = useRef<HTMLDivElement>(null)
  const choose = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    if (i === q.answer) { patchMini({ score: score + 1 }); uiChime('collect') } else uiChime('tap')
  }
  const next = () => { if (n + 1 === QUESTIONS) return endMini(score, QUESTIONS); setN(n + 1); setPicked(null) }
  useEffect(() => { if (n > 0) answers.current?.querySelector('button')?.focus({ preventScroll: true }) }, [n])
  return (
    <Panel title="SSN Trivia Quiz" onClose={leave} className="ssn-quiz" aside={<span className="ssn-level">{n + 1} of {QUESTIONS}</span>}>
      <p className="ssn-big" id="ssn-q">{q.prompt}</p>
      <div ref={answers} className="ssn-replies" role="group" aria-labelledby="ssn-q">
        {q.options.map((o, i) => <button key={`${n}-${o}`} type="button" data-first={i === 0 || undefined} aria-disabled={picked !== null || undefined} data-right={(picked !== null && i === q.answer) || undefined} data-wrong={(picked === i && i !== q.answer) || undefined} onClick={() => choose(i)}>{o}</button>)}
      </div>
      <div className="ssn-after" role="status">{picked !== null && <><p><strong>{picked === q.answer ? 'Right!' : 'Close — good to remember.'}</strong> {q.after}</p><button type="button" className="ssn-btn ssn-strong" autoFocus onClick={next}>{n + 1 === QUESTIONS ? 'See the result' : 'Next question'}</button></>}</div>
    </Panel>
  )
}
/** Leaving mid-round still banks what was scored. */
function leave() {
  const { mini } = useSession.getState()
  if (mini?.phase === 'play' && mini.score > 0) endMini(mini.score, INFO[mini.id].max)
  closeMini()
}

export function MiniLayer({ mini }: { mini: MiniState }) {
  if (mini.phase === 'ready') return <Ready mini={mini} />
  if (mini.phase === 'over') return <Over mini={mini} />
  if (mini.id === 'rally') return <RallyGame mini={mini} />
  if (mini.id === 'jali') return <CrestTileGame />
  if (mini.id === 'quiz') return <QuizGame mini={mini} />
  return <ThrowPad mini={mini} />
}
