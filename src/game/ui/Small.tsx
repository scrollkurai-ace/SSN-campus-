import { useEffect, useState } from 'react'
import { useGame } from '../../state/store'
import { useLift } from '../../world/lift'
import { BUILDINGS } from '../../world/buildings'
import { CHAI_MENU, sameOrder, type Order } from '../data/menu'
import { levelAt } from '../data/places'
import { playerPose } from '../../player'
import { emit, skipTo, travel } from '../director'
import { levelFor } from '../rules'
import { useSave } from '../save'
import { openCoffeeModal, recordMilestoneDone, show, toast, useSession } from '../session'
import { Guess, Icon, Panel } from './parts'

export function LiftMenu({ building }: { building: string }) {
  const stops = useLift((s) => s.stops[building]) ?? [], b = BUILDINGS.find((x) => x.id === building), here = b ? levelAt(b, playerPose.position.y) : 0
  const close = () => useLift.getState().show(null)
  return (
    <Panel title={b ? `${b.name} lift` : 'Lift'} onClose={close} className="ssn-lift">
      <ul>
        {[...stops].sort((x, y) => y.level - x.level).map((s) => (
          <li key={`${s.level}-${s.label}`}>
            <button type="button" aria-current={s.level === here || undefined} data-first={s.level !== here || undefined} onClick={() => { close(); if (s.level !== here) travel(s.spawn, s.heading) }}>
              <b>{s.level === 0 ? 'G' : s.level}</b><span>{s.label}{s.level === here && <small>You are here</small>}</span>
            </button>
          </li>
        ))}
      </ul>
      {stops.length === 0 && <p>The lift is still on its way. Try the stairs.</p>}
    </Panel>
  )
}

export function OrderPanel() {
  const [order, setOrder] = useState<Order>({}), [no, setNo] = useState(false), wanted = useSave((s) => s.order), total = Object.values(order).reduce((a, b) => a + b, 0)
  const add = (id: (typeof CHAI_MENU)[number]['id'], d: number) => { setNo(false); setOrder({ ...order, [id]: Math.min(6, Math.max(0, (order[id] ?? 0) + d)) }) }
  return (
    <Panel title="Ashwin's & Tea Kiosk" onClose={() => show(null)} className="ssn-order">
      <p className="ssn-lead">What did Mysorepak ask for?</p>
      <ul>
        {CHAI_MENU.map((m) => (
          <li key={m.id}>
            <span><strong>{m.name}</strong><small>{m.note}</small></span>
            <button type="button" onClick={() => add(m.id, -1)} disabled={!order[m.id]} aria-label={`One less ${m.name}`}><Icon name="minus" /></button>
            <output aria-label={`${m.name}: ${order[m.id] ?? 0}`}>{order[m.id] ?? 0}</output>
            <button type="button" onClick={() => add(m.id, 1)} aria-label={`One more ${m.name}`}><Icon name="plus" /></button>
          </li>
        ))}
      </ul>
      <div className="ssn-dock">
        {no && <p className="ssn-no" role="alert">Bajji smiles and shakes his head. &ldquo;Mysorepak never orders that. Check back with him!&rdquo;</p>}
        <button
          type="button"
          className="ssn-btn ssn-strong"
          disabled={total === 0}
          onClick={() => {
            if (wanted && !sameOrder(order, wanted)) return setNo(true)
            show(null)
            toast({ kind: 'note', title: 'Order packed hot', text: 'Two minutes before the puffs cool down. Hurry!' })
            emit('order')
          }}
        >Place the order</button>
      </div>
    </Panel>
  )
}

const RESTS = [
  [8, 'Until 8:00 AM', 'Morning rush', 'First bell is about to ring along Alumni Avenue.'],
  [12.6, 'Until midday', 'Lunch break', 'Main Canteen and Ashwin’s are buzzing.'],
  [17.5, 'Until golden hour', 'Golden hour', 'Warm light hits the Clock Tower Park.'],
  [20, 'Until Instincts night', 'After dark', 'Lights glow across the OAT and hostels.'],
] as const
export function RestPanel() {
  const hour = useGame((s) => s.hour)
  return (
    <Panel title="Rest" onClose={() => show(null)} className="ssn-rest">
      <p className="ssn-lead">How long do you want to rest?</p>
      <div className="ssn-replies">
        {RESTS.map(([to, label, title, text], i) => <button key={to} type="button" data-first={i === 0 || undefined} onClick={() => { show(null); skipTo(to, title, text) }}>{label}</button>)}
        <button type="button" onClick={() => { show(null); skipTo(hour + 1, 'One hour later', 'Power nap done.') }}>One hour</button>
      </div>
    </Panel>
  )
}

export function Finale() {
  const xp = useGame((s) => s.xp), badges = useGame((s) => s.badges), metres = useSave((s) => s.metres)
  useEffect(() => { recordMilestoneDone() }, [])
  return (
    <Panel title="4 years, done" onClose={() => show(null)} className="ssn-finale">
      <p className="ssn-big">You walked back through the OMR Main Gate, revisited the department blocks, grabbed canteen filter coffee, watched the Clock Tower turn gold, and reached the Main Auditorium farewell.</p>
      <p>You walked {metres < 1000 ? `${Math.round(metres)} metres` : `${(metres / 1000).toFixed(1)} km`}, reached level {levelFor(xp).number} and earned {badges.length} {badges.length === 1 ? 'badge' : 'badges'}.</p>
      <p>Stick around Kalavakkam: pick a river house, hunt all 40 puffs &amp; crest tiles, rally with Sundal, or beat the 8:00 AM Campus Dash.</p>
      <button type="button" className="ssn-btn ssn-strong" data-first onClick={() => show('journal')}>See side quests</button>{' '}
      <button type="button" className="ssn-btn ssn-coffee-btn" onClick={openCoffeeModal}>☕ Grab me a coffee</button>{' '}
      <button type="button" className="ssn-btn" onClick={() => show(null)}>Keep walking</button>
    </Panel>
  )
}

/** Time passing: royal-blue and gold lattice shutters sweep across the screen. */
export function Card({ title, text }: { title: string; text: string }) {
  useEffect(() => {
    const end = () => useSession.setState({ card: null }), id = setTimeout(end, 2600)
    const arm = setTimeout(() => { addEventListener('pointerdown', end); addEventListener('keydown', end) }, 500)
    return () => { clearTimeout(id); clearTimeout(arm); removeEventListener('pointerdown', end); removeEventListener('keydown', end) }
  }, [title, text])
  return <div className="ssn-card" role="status"><div><h2>{title}</h2><p>{text}</p></div></div>
}
export function Toasts() {
  const toasts = useSession((s) => s.toasts)
  return <div className="ssn-toasts"><ul aria-hidden="true">{toasts.map((t) => <li key={t.id} data-kind={t.kind}><span><strong>{t.title}</strong>{t.guess && <Guess />}{t.text && <small>{t.text}</small>}</span>{t.xp ? <b>+{t.xp} XP</b> : null}</li>)}</ul>{toasts.some((t) => t.reload) && <button type="button" className="ssn-btn ssn-strong" onClick={() => location.reload()}>Reload the page</button>}</div>
}

/** Over the building shell while a room finishes loading around the player. */
export const Opening = ({ name }: { name: string }) => <div className="ssn-opening" role="status"><div><h2>{name}</h2><p>Opening the doors…</p></div></div>
