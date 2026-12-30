import * as THREE from 'three'
import { drawSurface, type Raster, type Surface, type SurfaceName } from './textures'

/**
 * Hands out each texture at once as a single dot of its average colour, and fills in the real pixels when they are
 * drawn. Drawing happens in workers, so the page never freezes for it.
 */

/** What a surface looks like until then: red, green, blue, opacity. Leaves stay out of sight. */
const DOT: Partial<Record<SurfaceName, [number, number, number, number]>> = {
  brick: [134, 70, 58, 255], jali: [214, 200, 172, 255], stone: [218, 207, 186, 255], concrete: [222, 220, 215, 255], plaster: [235, 230, 220, 255], road: [120, 118, 116, 255],
  approach: [168, 158, 146, 255], court: [190, 178, 160, 255], grass: [112, 132, 70, 255], earth: [130, 104, 78, 255], asphalt: [84, 84, 86, 255], hedge: [70, 92, 46, 255], foliage: [88, 112, 50, 0],
}
/** These two have relief. The shader has to know from the start. */
const RELIEF: ReadonlySet<SurfaceName> = new Set<SurfaceName>(['brick', 'road'])

interface Live { map: THREE.DataTexture; normalMap?: THREE.DataTexture }
const made = new Map<SurfaceName, Live>()
const waiting = new Set<SurfaceName>()
let settled: (() => void)[] = []

const dot = (c: readonly number[], srgb: boolean) => {
  const t = new THREE.DataTexture(new Uint8Array(c), 1, 1)
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.needsUpdate = true
  return t
}
function fill(t: THREE.DataTexture, r: Raster) {
  // Its size changes, so what the graphics card holds has to go first.
  t.dispose()
  t.image = { data: r.data as unknown as Uint8Array<ArrayBuffer>, width: r.w, height: r.h }
  t.flipY = r.flipY
  t.wrapS = t.wrapT = r.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  t.repeat.set(1 / r.tile[0], 1 / r.tile[1])
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = !r.mips
  // A material that picks its cut by size samples by the longer side of a pixel too: twigs seen edge-on stay ragged.
  t.anisotropy = r.mips ? 1 : 8
  if (r.mips) t.mipmaps = r.mips.map((data, i) => ({ data: data as Uint8Array<ArrayBuffer>, width: r.w >> i, height: r.h >> i })) as unknown as typeof t.mipmaps
  t.needsUpdate = true
}
function arrive(name: SurfaceName, s: Surface) {
  const live = made.get(name)
  if (live) {
    fill(live.map, s.map)
    if (live.normalMap && s.normalMap) fill(live.normalMap, s.normalMap)
  }
  waiting.delete(name)
  if (waiting.size) return
  settled.forEach((f) => f())
  settled = []
}

let crew: Worker[] | null = null
let turn = 0
/** Old browsers, or a worker that will not start: one surface at a time here instead, with room to breathe between. */
function drawHere(name: SurfaceName) {
  if (typeof document === 'undefined') return
  setTimeout(() => { if (waiting.has(name)) arrive(name, drawSurface(name)) }, 0)
}
function hire(): Worker[] {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return []
  try {
    if (!new OffscreenCanvas(1, 1).getContext('2d')) return []
    return Array.from({ length: (navigator.hardwareConcurrency ?? 2) >= 4 ? 2 : 1 }, () => {
      const w = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = ({ data }: MessageEvent<{ name: SurfaceName; s: Surface }>) => arrive(data.name, data.s)
      w.onerror = () => { crew = []; [...waiting].forEach(drawHere) }
      return w
    })
  } catch { return [] }
}

export function surface(name: SurfaceName): Live {
  let s = made.get(name)
  if (s) return s
  s = { map: dot(DOT[name] ?? [190, 186, 180, 255], true) }
  if (RELIEF.has(name)) s.normalMap = dot([128, 128, 255, 255], false)
  made.set(name, s)
  waiting.add(name)
  crew ??= hire()
  if (crew.length) crew[turn++ % crew.length].postMessage(name)
  else drawHere(name)
  return s
}
/** Resolves once every texture asked for so far is drawn. */
export const surfacesReady = () => (waiting.size ? new Promise<void>((done) => { settled.push(done) }) : Promise.resolve())
/** Forgets a texture that was thrown away, so the next one to ask gets a new one. */
export const forgetSurfaces = () => made.clear()
