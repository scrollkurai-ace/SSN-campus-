import { useEffect, useState, type ComponentType } from 'react'

const TRIES = 4, RETRY_MS = 1200

/**
 * Like React.lazy for things the game can do without. A download that fails is tried again, and then reported, where
 * lazy would take the whole view down and remember the failure.
 */
export function lazyPart<P>(load: () => Promise<{ default: ComponentType<P> }>) {
  let part: ComponentType<P> | null = null
  return function usePart(on: boolean, onFail?: () => void): ComponentType<P> | null {
    const [, refresh] = useState(0)
    useEffect(() => {
      if (!on) return
      let live = true, timer: ReturnType<typeof setTimeout> | undefined
      const show = () => { if (live) refresh((n) => n + 1) }
      const go = (tries: number): unknown => (part ? show() : load().then((m) => { part = m.default; show() }, () => {
        if (!live) return
        if (tries >= TRIES) onFail?.()
        else timer = setTimeout(go, RETRY_MS * tries, tries + 1)
      }))
      go(1)
      return () => { live = false; clearTimeout(timer) }
      // Only switching it on starts a download.
    }, [on])
    return on ? part : null
  }
}
