import { useEffect, useState } from 'react'
import { useReducedMotion } from '../../player'
import { TOUR } from '../data/tour'
import { recordMilestoneDone, useSession } from '../session'
import { Guess, Icon } from './parts'

const SECONDS = 9
const to = (tour: number | null) => useSession.setState({ tour })

export function TourBar({ stop }: { stop: number }) {
  const calm = useReducedMotion(), [playing, setPlaying] = useState(!calm), { title, text, guess } = TOUR[stop], last = stop === TOUR.length - 1
  useEffect(() => {
    if (!playing || last) return
    const id = setTimeout(() => to(stop + 1), SECONDS * 1000)
    return () => clearTimeout(id)
  }, [playing, stop, last])
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && !last) to(stop + 1)
      if (e.key === 'ArrowLeft' && stop > 0) to(stop - 1)
      if (e.key === 'Escape') to(null)
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [stop, last])
  return (
    <section className="ssn-tour" aria-label="Guided tour">
      <div aria-live="polite">
        <h2>{title}{guess && <Guess />}</h2>
        <p>{text}</p>
      </div>
      <div className="ssn-tour-bar">
        <button type="button" onClick={() => to(stop - 1)} disabled={stop === 0} aria-label="Previous stop"><Icon name="back" /></button>
        {!last && <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause the tour' : 'Play the tour'}><Icon name={playing ? 'pause' : 'play'} /></button>}
        {!last && <button type="button" onClick={() => to(stop + 1)} aria-label="Next stop"><Icon name="next" /></button>}
        <span>{stop + 1} of {TOUR.length}</span>
        <button type="button" className="ssn-btn ssn-strong" onClick={() => { if (last) recordMilestoneDone(); to(null) }} autoFocus>{last ? 'Start walking' : 'Walk here'}</button>
      </div>
    </section>
  )
}
