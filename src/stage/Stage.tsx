import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { PCFSoftShadowMap, PerspectiveCamera, type Group } from 'three'
import { Environment, PostEffects, QUALITY } from '../env'
import { Player, TouchControls } from '../player'
import { useLoading } from '../state/loading'
import { useGame } from '../state/store'
import type { P3 } from '../types'
import { Curtain } from './Curtain'
import { RoomLight } from './RoomLight'
import { Sync } from './Sync'

export interface StageProps {
  /** Where the player starts: floor level, between the feet. */
  spawn: P3
  /** 0 looks north (-z). */
  heading?: number
  /** Start from, and keep saving, the player's last position. Default true. */
  resume?: boolean
  /** World content, inside both the Canvas and Physics. */
  children: ReactNode
  /** Ordinary DOM drawn over the view: HUD, menus, dialogs. */
  overlay?: ReactNode
  /** Called when the browser takes the graphics context away or restores it. */
  onLost?: () => void
  onRestored?: () => void
}

function WatchContext({ onLost, onRestored }: { onLost: () => void; onRestored: () => void }) {
  const gl = useThree((s) => s.gl)
  const canvas = gl.domElement
  useEffect(() => {
    gl.shadowMap.enabled = true
    gl.shadowMap.type = PCFSoftShadowMap
    const lost = (e: Event) => { e.preventDefault(); onLost() }
    const restored = () => {
      gl.shadowMap.enabled = true
      gl.shadowMap.type = PCFSoftShadowMap
      gl.shadowMap.needsUpdate = true
      onRestored()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    return () => {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
    }
  }, [gl, canvas, onLost, onRestored])
  return null
}

/** Keeps renderer size and camera aspect crisp across live resizes and portrait/landscape flips. */
function ViewportSync() {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    let timer = 0
    const apply = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      if (w <= 0 || h <= 0) return
      gl.setSize(w, h, false)
      if (camera instanceof PerspectiveCamera) {
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
    }
    const onOrient = () => {
      apply()
      window.clearTimeout(timer)
      // iOS Safari reports updated innerHeight a beat after orientationchange fires.
      timer = window.setTimeout(apply, 180)
    }
    window.addEventListener('resize', apply)
    window.addEventListener('orientationchange', onOrient)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', apply)
      window.removeEventListener('orientationchange', onOrient)
    }
  }, [gl, camera])
  return null
}

/**
 * Steps quality down if sustained frame rate drops below 25 FPS for 3+ seconds after load,
 * so lower-end phones stay smooth and playable rather than stuttering.
 */
function AdaptiveQuality() {
  const setDpr = useThree((s) => s.setDpr)
  const slowFor = useRef(0)
  const droppedDpr = useRef(false)
  const cooldown = useRef(0)

  useFrame((_, rawDelta) => {
    if (!useLoading.getState().ready || (typeof document !== 'undefined' && document.hidden)) {
      slowFor.current = 0
      return
    }
    if (cooldown.current > 0) {
      cooldown.current -= Math.min(rawDelta, 0.25)
      return
    }
    // Ignore isolated tab-resume or GC spikes.
    if (rawDelta > 0.5) return
    if (rawDelta > 0.04) {
      slowFor.current += rawDelta
      if (slowFor.current >= 3.0) {
        slowFor.current = 0
        cooldown.current = 6.0
        const { quality, set } = useGame.getState()
        if (quality === 'high') set({ quality: 'medium' })
        else if (quality === 'medium') set({ quality: 'low' })
        else if (!droppedDpr.current) {
          droppedDpr.current = true
          setDpr(0.85)
        }
      }
    } else if (rawDelta < 0.036) {
      slowFor.current = Math.max(0, slowFor.current - rawDelta * 1.5)
    }
  })
  return null
}

const nothing = () => {}

const isMobileTouch = () =>
  typeof navigator !== 'undefined' &&
  typeof window !== 'undefined' &&
  (navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches === true)

/**
 * Canvas, sky, physics, player and touch controls around any world. The overlay shows at once; the view follows when
 * the physics engine is here and the world is built. Lazy content inside `children` needs a <Suspense> of its own.
 */
export function Stage({ spawn, heading = 0, resume = true, children, overlay, onLost = nothing, onRestored = nothing }: StageProps) {
  const { maxDpr } = QUALITY[useGame((s) => s.quality)]
  const dprCap = isMobileTouch() ? Math.min(maxDpr, 1.5) : Math.min(maxDpr, 2)
  const player = useRef<Group>(null), ready = useLoading((s) => s.ready)
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden)

  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  return (
    <div className="stage" data-ready={ready || undefined} style={{ touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none' }}>
      <Canvas
        frameloop={hidden ? 'never' : 'always'}
        shadows="soft"
        dpr={[1, dprCap]}
        camera={{ fov: 60, near: 0.2, far: 1500, position: [spawn[0], spawn[1] + 2.4, spawn[2] + 4] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        role="application"
        aria-label="3D view of the campus. Walk with W A S D or the arrow keys, look with the mouse, use things with E."
      >
        <WatchContext onLost={onLost} onRestored={onRestored} />
        <ViewportSync />
        <AdaptiveQuality />
        <Environment />
        <Sync />
        <Curtain />
        <Suspense fallback={null}>
        <Physics>
          <group ref={player}><Player spawn={spawn} heading={heading} resume={resume} /></group>
          <RoomLight player={player} />
          {children}
        </Physics>
        </Suspense>
        <PostEffects />
      </Canvas>
      <TouchControls />
      {overlay}
    </div>
  )
}
