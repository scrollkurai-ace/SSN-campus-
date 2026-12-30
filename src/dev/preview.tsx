import { Suspense, lazy, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { Stage } from '../stage'
import type { P3 } from '../types'
import '../ui/base.css'
import { DevOverlay, DevProbe } from './probe'

/**
 * Dev-only: mounts any world, interior or game modules by default export, on a plain floor.
 * /preview.html?m=interiors/Mess.tsx,world/Academic.tsx&at=-35,0.2,96&h=1.57   (`floor=0` drops the plain ground)
 */
const modules = import.meta.glob<{ default: ComponentType }>(['../world/**/*.tsx', '../interiors/**/*.tsx', '../game/**/*.tsx'])
const q = new URLSearchParams(location.search)
const parts = (q.get('m') ?? '').split(',').filter(Boolean).map((name) => {
  const load = modules[`../${name}`]
  if (!load) throw new Error(`No module ${name}. Known: ${Object.keys(modules).join(', ')}`)
  return { name, Part: lazy(load) }
})
const at = (q.get('at') ?? '0,0.2,0').split(',').map(Number) as P3

const { KitBatch } = await import('../kit')
createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<p>Loading…</p>}>
    <Stage spawn={at} heading={Number(q.get('h') ?? 0)} resume={false} overlay={<DevOverlay />}>
      <DevProbe />
      {q.get('floor') !== '0' && (
        <KitBatch build={(b) => {
          b.collider([0, -0.5, 0], [800, 1, 800])
        }} />
      )}
      {parts.map(({ name, Part }) => <Suspense key={name} fallback={null}><Part /></Suspense>)}
    </Stage>
  </Suspense>,
)
