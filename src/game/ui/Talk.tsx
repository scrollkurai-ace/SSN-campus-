import { useEffect, useRef, useState } from 'react'
import { closeTalk } from '../director'
import { useSession, type Option, type Talk } from '../session'
import { Modal } from './parts'

/** What someone says, one line at a time, with replies at the end. */
export function TalkBox({ talk }: { talk: Talk }) {
  const [line, setLine] = useState(0), box = useRef<HTMLDivElement>(null)
  const last = line >= talk.lines.length - 1, options: Option[] = last ? (talk.options ?? [{ label: 'Bye', strong: true }]) : [{ label: 'Next', strong: true }]
  const choose = (o: Option) => {
    if (!last) return setLine(line + 1)
    const next = o.act?.()
    if (next) return useSession.setState({ talk: next })
    if (useSession.getState().talk === talk) closeTalk()
    else talk.onEnd?.()
  }
  useEffect(() => { (box.current?.querySelector<HTMLElement>('[data-strong]') ?? box.current?.querySelector('button'))?.focus({ preventScroll: true }) }, [line, talk])
  return (
    <Modal label={`${talk.name}, ${talk.role}`} onClose={closeTalk} className="ssn-talk">
      <div
        ref={box} className="ssn-talk-in"
        onKeyDown={(e) => {
          if (e.code === 'KeyE' && !e.repeat) { e.preventDefault(); e.stopPropagation(); choose(options.find((o) => o.strong) ?? options[0]) }
          if (/^Digit[1-9]$/.test(e.code)) { const o = options[Number(e.code[5]) - 1]; if (o) choose(o) }
        }}
      >
        <header><h2>{talk.name}</h2><span>{talk.role}</span></header>
        <p aria-live="polite">{talk.lines[line]}</p>
        <div className="ssn-replies">{options.map((o) => <button key={o.label} type="button" data-strong={o.strong || undefined} onClick={() => choose(o)}>{o.label}</button>)}</div>
      </div>
    </Modal>
  )
}
