import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { Texture, type Material, type Mesh } from 'three'
import { surfacesReady } from '../kit/surfaces'
import { useLoading, whenBuilt } from '../state/loading'

/** Longest wait for the graphics driver. After that the view opens anyway and finishes in front of the player. */
const PATIENCE = 6000
const pause = () => new Promise((done) => setTimeout(done, 0))
const within = (ms: number, p: Promise<unknown>) => Promise.race([p, new Promise((done) => setTimeout(done, ms))])

/**
 * Draws nothing until the campus stands, its textures are in and its shaders are compiled. Drawing half of it would
 * compile them one by one on this thread and freeze the page.
 */
export function Curtain() {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera)
  useEffect(() => {
    if (useLoading.getState().ready) return
    const draw = gl.render
    let live = true
    gl.render = () => {}
    const open = () => {
      if (!live) return
      live = false
      gl.render = draw
      // Two frames, so there is a picture behind the curtain when it opens.
      requestAnimationFrame(() => requestAnimationFrame(() => useLoading.setState({ ready: true })))
    }
    void (async () => {
      await whenBuilt()
      await pause()
      const compiled = gl.compileAsync(scene, camera)
      await within(PATIENCE, Promise.all([compiled, surfacesReady()]))
      // Textures go to the graphics card a few at a time for the same reason.
      const seen = new Set<Texture>()
      scene.traverse((o) => {
        const m = (o as Mesh).material as Material | Material[] | undefined
        for (const x of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(x)) if (v instanceof Texture && v.image) seen.add(v)
      })
      let since = performance.now()
      for (const t of seen) {
        if (!live) return
        gl.initTexture(t)
        if (performance.now() - since > 12) { await pause(); since = performance.now() }
      }
    })().catch(() => undefined).then(open)
    return () => {
      live = false
      gl.render = draw
    }
  }, [gl, scene, camera])
  return null
}
