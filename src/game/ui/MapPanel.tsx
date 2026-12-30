import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { playerPose } from '../../player'
import { useGame } from '../../state/store'
import type { P3 } from '../../types'
import { BUILDINGS } from '../../world/buildings'
import { TRAVEL, type Travel } from '../data/places'
import { travel } from '../director'
import { guide, show } from '../session'
import { toMap } from './mapArt'
import { PINS, nearestPin } from './mapPins'
import { campusSheet } from './MiniMap'
import { Guess, Panel } from './parts'

const doorOf = (id: string): P3 => {
  const { p: [x, y, z], side } = BUILDINGS.find((b) => b.id === id)!.doors[0]
  return [x + (side === 'e' ? 1.4 : side === 'w' ? -1.4 : 0), y, z + (side === 's' ? 1.4 : side === 'n' ? -1.4 : 0)]
}
const go = (t: Travel) => { travel(t.p, t.heading, t.building ? doorOf(t.building) : undefined); show(null) }
const groups = [
  { id: '', name: 'Official campus landmarks', stops: TRAVEL.filter((t) => t.building === null) },
  ...BUILDINGS.map((b) => ({ id: b.id, name: b.name, stops: TRAVEL.filter((t) => t.building === b.id) })),
].filter((g) => g.stops.length)

export function MapPanel() {
  const canvas = useRef<HTMLCanvasElement>(null), visited = useGame((s) => s.visited), [hot, setHot] = useState<string | null>(null), [picked, setPicked] = useState<string | null>(null), goButton = useRef<HTMLButtonElement>(null)
  const me = useMemo(() => ({ at: toMap(playerPose.position.x, playerPose.position.z), turn: -playerPose.heading, goal: guide.active ? toMap(guide.x, guide.z) : null }), [])
  useEffect(() => {
    const art = campusSheet(), c = canvas.current!
    c.width = art.width
    c.height = art.height
    c.getContext('2d')!.drawImage(art, 0, 0)
  }, [])
  const chosen = PINS.find((p) => p.id === picked), shown = hot ?? picked
  useEffect(() => { if (picked) goButton.current?.focus({ preventScroll: true }) }, [picked])
  const pinUnder = (e: MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return nearestPin(e.clientX - r.left, e.clientY - r.top, r.width, r.height) }
  const pct = ([x, y]: readonly [number, number]) => ({ left: `${x * 100}%`, top: `${y * 100}%` })
  return (
    <Panel title="Official SSN + SNU Chennai Map" onClose={() => show(null)} className="ssn-map">
      <div className="ssn-map-art">
        <div onClick={(e) => { const id = pinUnder(e); if (id) setPicked(id) }} onPointerMove={(e) => { if (e.pointerType === 'mouse') setHot(pinUnder(e)) }} onPointerLeave={() => setHot(null)}>
          <canvas ref={canvas} role="img" aria-label="Official SSN College of Engineering and Shiv Nadar University Chennai campus map. North is at the top. OMR Main Gate, SACE, iFound, and Thiruporur Bypass are on the east. Clock Tower Park and Ashwins Store sit at the centre. Open Air Theater and Gents Hostels sit south-east. Ladies Hostel and Sports Complex sit north-west. SNU Chennai, SSN Cricket Field, and Kalavakkam SW Lake sit on the west and south-west." />
          {me.goal && <i className="ssn-goal" style={pct(me.goal)} aria-hidden="true" />}
          {PINS.map((p) => (
            <button key={p.id} type="button" className="ssn-pin" data-hot={shown === p.id || undefined} data-new={!visited.includes(p.id) || undefined} data-side={p.at[0] < 0.25 ? 'left' : p.at[0] > 0.75 ? 'right' : undefined} style={pct(p.at)} aria-pressed={picked === p.id} onClick={(e) => { e.stopPropagation(); setPicked(p.id) }} aria-label={`Pick ${p.name}`}><i /><span>{p.name}</span></button>
          ))}
          <i className="ssn-me" style={{ ...pct(me.at), transform: `translate(-50%, -50%) rotate(${me.turn}rad)` }} aria-hidden="true" />
        </div>
      </div>
      <div className="ssn-map-pick" data-on={chosen ? '' : undefined}>
        <p aria-live="polite">{chosen ? <><strong>{chosen.name}</strong> {chosen.stop.guess && <Guess />}</> : 'Pick a pin, or a place from the list.'}</p>
        {chosen && <button ref={goButton} type="button" className="ssn-btn ssn-strong" aria-label={`Go to ${chosen.name}`} onClick={() => go(chosen.stop)}>Go there</button>}
      </div>
      <div className="ssn-map-list">
        <p className="ssn-lead">Fast travel jumps straight there. Walking distance still counts towards the 100 km alumni walk.</p>
        {groups.map((g) => (
          <section key={g.id}>
            <h3>{g.name}</h3>
            <ul>
              {g.stops.map((t) => (
                <li key={t.id}>
                  <button type="button" className="ssn-stop" onClick={() => go(t)} onPointerEnter={() => setHot(t.id)} onPointerLeave={() => setHot(null)}>
                    <strong>{t.name}</strong>
                    <small>{t.building ? `${t.level === 0 ? 'Ground floor' : `Level ${t.level}`}. ` : ''}{t.blurb}</small>
                    <span className="ssn-tags">{t.guess && <Guess />}{visited.includes(t.id) && <span className="ssn-been">Visited</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="ssn-lead">Roads, boundary &amp; SW lake derived from © OpenStreetMap contributors (ODbL). Pin layout aligned to SSN&apos;s published campus map.</p>
      </div>
    </Panel>
  )
}
