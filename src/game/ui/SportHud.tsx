import { useEffect } from 'react'
import { useSession } from '../session'
import { closeActiveSport, triggerSportAction } from '../sportAction'

/**
 * Sleek non-blocking floating HUD shared by all playable campus sports
 * (Shuttle, Indoor/Outdoor Basketball, Tennis, Mech Cricket & Football, Cricket & Football Stadiums).
 */
export function SportHud() {
  const hud = useSession((s) => s.sportHud)

  useEffect(() => {
    if (!hud) return
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === 'Escape') {
        e.preventDefault()
        closeActiveSport()
      } else if (e.code === 'Space') {
        e.preventDefault()
        triggerSportAction()
      }
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [hud !== null])

  if (!hud) return null
  const pct = hud.timingPct !== undefined ? Math.max(0, Math.min(100, hud.timingPct)) : null

  return (
    <section
      className="ssn-sporthud"
      role="region"
      aria-label={hud.title}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <header className="ssn-sporthud-head">
        <div>
          <strong>{hud.title}</strong>
          <small>{hud.subtitle}</small>
        </div>
        <button
          type="button"
          className="ssn-sporthud-x"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); closeActiveSport() }}
          aria-label="Close sport"
        >
          &times;
        </button>
      </header>

      <div className="ssn-sporthud-stats">
        <span>Score <b>{hud.score}</b>{hud.target ? ` / ${hud.target}` : ''}</span>
        {hud.shotsLeft !== undefined && <span>Left <b>{hud.shotsLeft}</b></span>}
      </div>

      <p className="ssn-sporthud-status" role="status">{hud.status}</p>

      {pct !== null && (
        <div className="ssn-sporthud-meter" aria-hidden="true">
          <div className="ssn-sporthud-sweet" />
          <div className="ssn-sporthud-bull" />
          <i className="ssn-sporthud-needle" style={{ left: `${pct}%` }} />
        </div>
      )}

      <div className="ssn-sporthud-actions">
        <button
          type="button"
          className="ssn-sporthud-go"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); triggerSportAction() }}
        >
          {hud.actionLabel} <kbd>Space</kbd>
        </button>
      </div>
    </section>
  )
}
