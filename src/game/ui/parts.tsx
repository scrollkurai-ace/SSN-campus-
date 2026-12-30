import { useEffect, useRef, type ReactNode } from 'react'
import { dropClick } from '../../player'

export type IconName = 'journal' | 'map' | 'options' | 'close' | 'arrow' | 'lift' | 'next' | 'back' | 'pause' | 'play' | 'check' | 'sound' | 'mute' | 'plus' | 'minus' | 'walk'
const PATHS: Record<IconName, ReactNode> = {
  journal: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Z" /><path d="M9 9h6M9 13h6" /></>,
  map: <><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20Z" /><path d="M9 4v13.5M15 6.5V20" /></>,
  options: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  arrow: <path d="M12 3 20 15h-5v6H9v-6H4Z" fill="currentColor" stroke="none" />,
  lift: <><rect x="5" y="3" width="14" height="18" /><path d="M12 3v18M8 10l1.5-2L11 10M13 14l1.5 2 1.5-2" /></>,
  next: <path d="M9 5l7 7-7 7" />, back: <path d="M15 5l-7 7 7 7" />,
  pause: <path d="M8 5v14M16 5v14" />, play: <path d="M8 5l11 7-11 7Z" />, check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  sound: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />, minus: <path d="M5 12h14" />,
  walk: <><circle cx="13" cy="4.5" r="1.8" /><path d="M12.5 8.5 10 13l3.5 2.5L15 21M10 13l-3 7M12.5 8.5l3 3.5h3M12.5 8.5 8.5 10l-1 3" /></>,
}
/** Subtle label for spaces reconstructed from alumni memory rather than measured plans. */
export const Guess = () => <span className="ssn-guess">Approx.</span>
export const Icon = ({ name }: { name: IconName }) => <svg className="ssn-icon" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>

/** A native modal: the browser traps focus, handles Escape and gives focus back when it closes. */
export function Modal({ label, onClose, className = '', children, closable = true }: { label: string; onClose: () => void; className?: string; children: ReactNode; closable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true })
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref} className={`ssn-modal ${className}`} aria-label={label}
      onCancel={(e) => { e.preventDefault(); if (closable) onClose() }}
      onPointerDown={(e) => {
        if (!closable || e.target !== ref.current) return
        const r = ref.current!.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
          dropClick(e.pointerId)
          onClose()
        }
      }}
    >
      {children}
    </dialog>
  )
}
/** Standard SSN panel: sandstone stone, royal-blue frame, lattice header band, close button. */
export function Panel({ title, onClose, children, className = '', aside }: { title: string; onClose: () => void; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <Modal label={title} onClose={onClose} className={`ssn-panel ${className}`}>
      <div className="ssn-panel-in">
        <header className="ssn-head">
          <h2>{title}</h2>
          {aside}
          <button
            type="button"
            className="ssn-close"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onClose() }}
            aria-label={`Close ${title.toLowerCase()}`}
          ><Icon name="close" /></button>
        </header>
        <div className="ssn-body">{children}</div>
      </div>
    </Modal>
  )
}
export function Choice<T extends string | number>({ label, value, options, onChange, note }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; note?: string }) {
  return (
    <fieldset className="ssn-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([v, text]) => (
          <label key={String(v)} data-on={v === value || undefined}>
            <input type="radio" name={label} checked={v === value} onChange={() => onChange(v)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
      {note && <p>{note}</p>}
    </fieldset>
  )
}
export const Meter = ({ value, label }: { value: number; label: string }) => (
  <div className="ssn-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}><i style={{ transform: `scaleX(${Math.min(1, Math.max(0, value))})` }} /></div>
)
