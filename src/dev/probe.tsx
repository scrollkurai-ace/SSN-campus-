import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import { env, indoor, useEnv } from '../env'
import { mountBicycle, playerPose, sitAt, standUp, suspendPlayerCamera, teleport, usePlayerState } from '../player'
import { useGame } from '../state/store'
import type { P3 } from '../types'
import './probe.css'

const FRAMES = 240
const times = new Float32Array(FRAMES)
let count = 0
let last = 0
const stats = { calls: 0, triangles: 0 }

/** Frame times over the last few seconds, and what the last frame drew, shadow passes and effects included. */
function report() {
  const n = Math.min(count, FRAMES)
  const sorted = Array.from(times.subarray(0, n)).sort((a, b) => a - b)
  const at = (q: number) => sorted[Math.min(n - 1, Math.floor(n * q))] ?? 0
  return { frames: n, fps: Math.round(1000 / (at(0.5) || Infinity)), medianMs: +at(0.5).toFixed(1), p95Ms: +at(0.95).toFixed(1), ...stats }
}

/** Counts whole frames. Mount once; also puts `window.ru` in place for poking at the scene from the console. */
export function DevProbe() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const { world, rapier } = useRapier()

  useFrame(() => {
    stats.calls = gl.info.render.calls
    stats.triangles = gl.info.render.triangles
    gl.info.reset()
    const now = performance.now()
    if (last) times[count++ % FRAMES] = now - last
    last = now
  }, -1000)

  useEffect(() => {
    gl.info.autoReset = false
    let release: (() => void) | null = null
    const api = {
      gl, scene, camera, world, rapier, env, indoor, playerPose, useGame, useEnv, usePlayerState, teleport, sitAt, standUp, mountBicycle, report,
      restart: () => { count = last = 0 },
      /** Hold the camera at a point, looking at another; `free()` gives it back. */
      look: (from: P3, to: P3) => {
        release ??= suspendPlayerCamera()
        camera.position.set(...from)
        camera.lookAt(...to)
      },
      free: () => {
        release?.()
        release = null
      },
    }
    Object.assign(window, { ru: api })
    return () => {
      api.free()
      gl.info.autoReset = true
      delete (window as { ru?: unknown }).ru
    }
  }, [gl, scene, camera, world, rapier])
  return null
}

/** Frame cost, position and the current interaction prompt. Test scenes only. */
export function DevOverlay() {
  const line = useRef<HTMLParagraphElement>(null)
  const prompt = usePlayerState((s) => s.prompt)
  useEffect(() => {
    const id = setInterval(() => {
      if (!line.current) return
      const r = report(), { x, y, z } = playerPose.position
      line.current.textContent = `${r.fps} fps, ${r.calls} draws, ${Math.round(r.triangles / 1000)}k tris | ${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}${indoor.current ? ' indoors' : ''} | ${env.hour.toFixed(1)} h`
    }, 500)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="dev">
      <p ref={line} aria-hidden="true" />
      {prompt && <p className="dev-prompt"><kbd>E</kbd> {prompt.label}</p>}
    </div>
  )
}
