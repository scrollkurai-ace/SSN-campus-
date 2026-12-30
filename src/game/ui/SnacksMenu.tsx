import { uiChime } from '../../env'
import { show, startSnack } from '../session'
import { Panel } from './parts'

const NOSTALGIA_LINE = 'Best 10-minute break between ChemE and Civil classes.'

const SNACKS = [
  {
    id: 'puff-samosa',
    label: 'Egg / Veg Puff & Samosa',
    quote: 'Flaky hot straight from the glass warmer before the tray empties.',
    tag: '₹15–20 · Break Classic',
    swatch: '#d98a2b',
  },
  {
    id: 'coffee-chai',
    label: 'Filter Coffee / Masala Chai',
    quote: 'Frothy steel tumbler reset between morning labs and lectures.',
    tag: '₹15 · Instant Wake-Up',
    swatch: '#6b3e26',
  },
  {
    id: 'rosemilk-coldcoffee',
    label: 'Chilled Rose Milk / Cold Coffee',
    quote: 'Straight out of the glowing cooler against the Chennai heat.',
    tag: '₹35–40 · Chilled Favorite',
    swatch: '#e8589a',
  },
  {
    id: 'maggi-omelette',
    label: 'Hot Maggi / Bread Omelette',
    quote: 'The unstoppable post-practical combo shared with the whole gang.',
    tag: '₹45 · Hot Off The Pan',
    swatch: '#e6b835',
  },
  {
    id: 'cold-drinks',
    label: 'Cold Soft Drinks & Snacks',
    quote: 'Ice-cold bottles, chips, and biscuits for the shaded stone bench.',
    tag: '₹20+ · Grab & Go',
    swatch: '#1c92d2',
  },
] as const

/** Royal-blue, cream, and gold Campus Snacks & Beverages menu between ChemE & Civil (panel: 'snacks'). */
export function SnacksMenu() {
  const pick = (item: (typeof SNACKS)[number]) => {
    uiChime('success')
    startSnack({ id: item.id, label: item.label, quote: NOSTALGIA_LINE })
  }

  return (
    <Panel
      title="Campus Snacks & Beverages"
      onClose={() => show(null)}
      className="ssn-mess-menu"
      aside={<span className="ssn-level">+28% Speed · 60s</span>}
    >
      <p className="ssn-lead">
        Tucked right between Chemical Engineering and Civil &amp; EEE. Pick a break-time treat for a refreshing 60-second stamina boost—then grab a seat on the shaded stone benches outside!
      </p>
      <ul className="ssn-mess-grid">
        {SNACKS.map((s, i) => (
          <li key={s.id}>
            <button type="button" data-first={i === 0 || undefined} onClick={() => pick(s)}>
              <span className="ssn-mess-swatch" style={{ background: s.swatch }} aria-hidden="true" />
              <span className="ssn-mess-info">
                <small>{s.tag}</small>
                <strong>{s.label}</strong>
                <em>&ldquo;{s.quote}&rdquo;</em>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
