import { uiChime } from '../../env'
import { show, startMeal } from '../session'
import { Panel } from './parts'

const MEALS = [
  {
    id: 'pongal',
    label: 'Hot Pongal & Vada',
    quote: 'Pure ghee comfort that makes you forget the 8 AM lab.',
    tag: 'Morning Favorite',
    swatch: '#f2c54c',
  },
  {
    id: 'sambar',
    label: 'Sambar Rice & Curd',
    quote: 'Hostel staple—infinite refill energy unlocked.',
    tag: 'Afternoon Fuel',
    swatch: '#d97b24',
  },
  {
    id: 'chapati',
    label: 'Chapati & Kurma',
    quote: 'Tuesday night rescue mission, crispy edges optional.',
    tag: 'Dinner Classic',
    swatch: '#c48f50',
  },
  {
    id: 'biryani',
    label: 'Sunday Special Biryani',
    quote: 'Queue starts at 12:15 PM sharp. Worth every minute!',
    tag: 'Weekend Legend',
    swatch: '#a5523f',
  },
] as const

/** Royal-blue, cream, and gold Hostel Mess meal selector (panel: 'mess'). */
export function MessMenu() {
  const pick = (meal: (typeof MEALS)[number]) => {
    uiChime('success')
    startMeal({ id: meal.id, label: meal.label, quote: meal.quote, tableIdx: 0 })
  }

  return (
    <Panel title="SSN Hostel Mess (UG Mess)" onClose={() => show(null)} className="ssn-mess-menu" aside={<span className="ssn-level">+28% Speed · 60s</span>}>
      <p className="ssn-lead">Grab a hot stainless-steel plate. Every meal sits you at a dining bench and unlocks a 60-second stamina boost across campus.</p>
      <ul className="ssn-mess-grid">
        {MEALS.map((m, i) => (
          <li key={m.id}>
            <button type="button" data-first={i === 0 || undefined} onClick={() => pick(m)}>
              <span className="ssn-mess-swatch" style={{ background: m.swatch }} aria-hidden="true" />
              <span className="ssn-mess-info">
                <small>{m.tag}</small>
                <strong>{m.label}</strong>
                <em>&ldquo;{m.quote}&rdquo;</em>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
