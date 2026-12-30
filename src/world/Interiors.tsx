import { useFrame } from '@react-three/fiber'
import { Component, Suspense, memo, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { Group } from 'three'
import { playerPose } from '../player'
import { inView } from './inView'
import { INTERIORS, SLACK, away, setPhase, type Interior } from './nearInteriors'

const CHECK_SECONDS = 0.2
const RETRY_MS = 2500, TRIES = 6

/** Reports once everything below it is mounted: children's effects, colliders included, run before this one. */
function Mounted({ id, children }: { id: string; children: ReactNode }) {
  useEffect(() => {
    setPhase(id, 'ready')
    return () => setPhase(id, null)
  }, [id])
  return children
}

/** One broken room must not take the campus with it. Its door simply stays shut. */
class Contain extends Component<{ id: string; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch() { setPhase(this.props.id, 'failed') }
  render() { return this.state.broken ? null : this.props.children }
}

const loaded = new Map<string, ComponentType>()
const pending = new Map<string, Promise<unknown>>()
/** Fetches an interior's code once. A dropped connection can be tried again. */
function fetchPart(it: Interior): Promise<unknown> {
  let p = pending.get(it.id)
  if (!p) {
    p = it.load().then((m) => { loaded.set(it.id, m.default) })
    pending.set(it.id, p)
    p.catch(() => pending.delete(it.id))
  }
  return p
}

function usePart(it: Interior): ComponentType | null {
  const [, refresh] = useState(0)
  useEffect(() => {
    // It may have arrived between drawing and now, fetched ahead by the quiet loader.
    if (loaded.has(it.id)) return refresh((n) => n + 1)
    let live = true, timer = 0
    setPhase(it.id, 'loading')
    const go = (tries: number) => fetchPart(it).then(
      () => { if (live) refresh((n) => n + 1) },
      () => {
        if (!live) return
        if (tries >= TRIES) setPhase(it.id, 'failed')
        timer = window.setTimeout(go, RETRY_MS * Math.min(tries, 6), tries + 1)
      },
    )
    go(1)
    return () => {
      live = false
      clearTimeout(timer)
      if (!loaded.has(it.id)) setPhase(it.id, null)
    }
  }, [it])
  return loaded.get(it.id) ?? null
}

/** Drawn only where it can be seen; it stays solid either way. */
const Room = memo(function Room({ it }: { it: Interior }) {
  const group = useRef<Group>(null), Part = usePart(it)
  useFrame(({ camera }) => {
    if (group.current) group.current.visible = it.seen(camera.position.x, camera.position.y, camera.position.z, inView(camera))
  })
  if (!Part) return null
  return (
    <group ref={group} name={`interior:${it.id}`}>
      <Contain id={it.id}><Suspense fallback={null}><Mounted id={it.id}><Part /></Mounted></Suspense></Contain>
    </group>
  )
})

/**
 * Loads the rooms near the player and drops the ones left behind. A lift, fast travel or a saved position needs nothing
 * special: the player is there at once, held still by `floorReady`, and what is near them loads.
 */
export function Interiors() {
  const [on, setOn] = useState<readonly string[]>([])
  const live = useRef({ wait: 0, on: on as string[] }).current

  useFrame((_, dt) => {
    if ((live.wait -= dt) > 0 || !playerPose.ready) return
    live.wait = CHECK_SECONDS
    const { x, z } = playerPose.position
    let add: Interior | null = null, least = Infinity, drop = false
    for (const it of INTERIORS) {
      const d = away(it.building.rect, x, z), has = live.on.includes(it.id)
      if (has && d > it.near + SLACK) drop = true
      if (!has && d < it.near && d < least) { least = d; add = it }
    }
    if (!add && !drop) return
    // Nearest first, one at a time, so a building with three parts never stalls a single frame with all of them.
    live.on = live.on.filter((id) => { const it = INTERIORS.find((i) => i.id === id)!; return away(it.building.rect, x, z) <= it.near + SLACK })
    if (add) live.on.push(add.id)
    setOn([...live.on])
  })

  // Once the campus is up, quietly fetch the rest, so doors open at once later on.
  useEffect(() => {
    const save = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
    if (save) return
    let live = true
    const id = setTimeout(async () => {
      for (const it of INTERIORS) if (live) await fetchPart(it).catch(() => undefined)
    }, 6000)
    return () => { live = false; clearTimeout(id) }
  }, [])

  return <>{INTERIORS.filter((it) => on.includes(it.id)).map((it) => <Room key={it.id} it={it} />)}</>
}
