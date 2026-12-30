import { Component, Suspense, useEffect, useState, use, type ComponentType, type ReactNode } from 'react'
import type { P3 } from './types'

/**
 * A playable place. `default` is mounted inside the Canvas and Physics; `Overlay` is plain DOM over the view.
 * The campus itself is `src/world/index.tsx`.
 */
export interface SceneModule {
  default: ComponentType
  START: { position: P3; heading: number }
  Overlay?: ComponentType
  /** False for test scenes, so they neither read nor overwrite the saved position. Default true. */
  resume?: boolean
}

const campus = (): Promise<SceneModule> => import('./world')
/** Every material and prop, at /?scene=gallery. Development only, stripped from production builds. */
const gallery = import.meta.env.DEV ? (): Promise<SceneModule> => import('./dev/TestScene') : null

const wanted = new URLSearchParams(location.search).get('scene')

function hasWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}
const supported = hasWebGL2()
// The engine and the campus arrive side by side, after this small file has put something on screen.
const loading = supported ? Promise.all([(wanted === 'gallery' && gallery ? gallery : campus)(), import('./stage')]) : null

function Notice({ title, children, reload = false }: { title: string; children?: ReactNode; reload?: boolean }) {
  return (
    <main className="notice" role={reload ? 'alert' : undefined}>
      <div>
        <h1>{title}</h1>
        {children}
        {reload && <button type="button" onClick={() => location.reload()}>Reload the page</button>}
      </div>
    </main>
  )
}

function Broken() {
  // Loaded only here, so this small first file stays small. Without it there is simply no second button.
  const [lighter, setLighter] = useState<(() => void) | null>(null)
  useEffect(() => {
    import('./state/store').then(({ useGame }) => {
      if (useGame.getState().quality !== 'low') setLighter(() => () => { useGame.getState().set({ quality: 'low' }); location.reload() })
    }, () => undefined)
  }, [])
  return (
    <Notice title="The 3D view stopped working" reload>
      <p>Your progress is saved on this device. Reloading usually fixes it. If it keeps happening, close other heavy tabs, or use lighter graphics.</p>
      {lighter && <p><button type="button" onClick={lighter}>Reload with lighter graphics</button></p>}
    </Notice>
  )
}

const Unsupported = () => (
  <Notice title="Back at SSN needs WebGL 2 on this device">
    <p>This browser or device does not have WebGL 2 enabled right now, so the 3D campus cannot render here.</p>
    <ul>
      <li>Open this link in a recent version of <strong>Chrome, Safari, or Edge</strong>.</li>
      <li>If you opened this from WhatsApp or LinkedIn, tap <strong>Open in Browser</strong> for full 3D support.</li>
      <li>On a laptop or desktop, turn on <strong>Hardware Acceleration</strong> in your browser settings and restart.</li>
    </ul>
  </Notice>
)

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() {
    // Error captured cleanly by the fallback UI; avoid spamming console noise in production.
  }
  render() { return this.state.failed ? <Broken /> : this.props.children }
}

function Game({ scene }: { scene: NonNullable<typeof loading> }) {
  const [{ default: World, START, Overlay, resume }, { Stage }] = use(scene)
  const [lost, setLost] = useState(false)
  return (
    <>
      {lost && <Broken />}
      <div style={lost ? { visibility: 'hidden', position: 'fixed', inset: 0, pointerEvents: 'none' } : undefined}>
        <Stage spawn={START.position} heading={START.heading} resume={resume} overlay={!lost && Overlay && <Overlay />} onLost={() => setLost(true)} onRestored={() => setLost(false)}>
          <World />
        </Stage>
      </div>
    </>
  )
}

export default function App() {
  if (!loading) return <Unsupported />
  return (
    <Guard>
      {/* Nothing here: the page itself shows the gate until something is in the root. See index.html. */}
      <Suspense fallback={null}>
        <Game scene={loading} />
      </Suspense>
    </Guard>
  )
}
