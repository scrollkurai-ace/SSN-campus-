import { drawSurface, type SurfaceName } from './textures'

/** Draws one surface at a time and hands its pixels over without copying them. */
self.onmessage = ({ data: name }: MessageEvent<SurfaceName>) => {
  const s = drawSurface(name)
  const buffers = new Set([s.map, s.normalMap].flatMap((r) => (r ? [r.data, ...(r.mips ?? [])] : [])).map((a) => a.buffer as ArrayBuffer))
  ;(self as unknown as Worker).postMessage({ name, s }, [...buffers])
}
