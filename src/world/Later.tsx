import { useEffect, useRef, useState, type ReactNode } from 'react'
import { built, enqueue } from '../state/loading'

/** Builds what is inside when its turn comes, one piece at a time in the order they appear. Nothing inside may suspend. */
export function Later({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false), counted = useRef(false)
  useEffect(() => {
    if (on) {
      if (!counted.current) built()
      counted.current = true
      return
    }
    const piece = enqueue(() => setOn(true))
    return () => { piece.gone = true }
  }, [on])
  return on ? children : null
}
