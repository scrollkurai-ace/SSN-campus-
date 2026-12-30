import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { rng } from '../../kit'
import { makeCanvas } from '../../kit/textures'

const SEGMENTS = 72

/** Far tree lines: soft round crowns with gaps, one strip that repeats round the horizon. */
function treeLine(): THREE.CanvasTexture {
  const W = 2048, H = 128, [canvas, g] = makeCanvas(W, H), r = rng(11)
  g.clearRect(0, 0, W, H)
  const tones = ['#45583a', '#516643', '#3d4f35', '#5d7049']
  let x = 0
  while (x < W) {
    const clump = 60 + r() * 260, tall = 0.35 + r() * 0.6
    for (let i = 0; i < clump / 5; i++) {
      const cx = x + r() * clump, h = H * tall * (0.45 + r() * 0.55), s = 9 + r() * 15
      g.fillStyle = tones[Math.floor(r() * tones.length)]
      for (const ox of [-W, 0, W]) {
        g.beginPath()
        g.ellipse(cx + ox, H - h + s, s * 1.15, s, 0, 0, 7)
        g.fill()
        g.fillRect(cx + ox - s * 0.7, H - h + s, s * 1.4, h)
      }
    }
    x += clump + r() * 130
  }
  g.fillStyle = tones[2]
  g.fillRect(0, H - 9, W, 9)
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function ring(radii: readonly { r: number; h: number; repeat: number; shift: number }[], y0: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  for (const { r, h, repeat, shift } of radii) for (let i = 0; i <= SEGMENTS; i++) {
    const a = (i / SEGMENTS) * Math.PI * 2, base = pos.length / 3
    for (const t of [0, 1]) {
      pos.push(Math.cos(a) * r, y0 + (h - y0) * t, Math.sin(a) * r)
      nor.push(0, 1, 0)
      uv.push((i / SEGMENTS) * repeat + shift, t)
    }
    if (i < SEGMENTS) idx.push(base, base + 2, base + 3, base, base + 3, base + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/** Distant trees, then a band of haze in the colour of the fog that hides where the land stops. */
export function Horizon() {
  const { trees, haze } = useMemo(() => {
    const leaves = new THREE.MeshLambertMaterial({ map: treeLine(), alphaTest: 0.5, side: THREE.DoubleSide })
    const trees = new THREE.Mesh(ring([{ r: 640, h: 13, repeat: 9, shift: 0 }, { r: 800, h: 19, repeat: 10, shift: 0.37 }], 0), leaves)
    const mist = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    mist.onBeforeCompile = (s) => {
      s.vertexShader = `varying float vUp;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = uv.y;')
      s.fragmentShader = `varying float vUp;\n${s.fragmentShader}`.replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          gl_FragColor = vec4( fogColor, 1.0 - smoothstep( 0.12, 1.0, vUp ) );
        #else
          discard;
        #endif`)
    }
    mist.customProgramCacheKey = () => 'site-haze'
    const haze = new THREE.Mesh(ring([{ r: 900, h: 60, repeat: 1, shift: 0 }], -9), mist)
    for (const m of [trees, haze]) {
      m.matrixAutoUpdate = false
      m.frustumCulled = false
    }
    haze.renderOrder = -1
    return { trees, haze }
  }, [])
  useEffect(() => () => {
    for (const m of [trees, haze]) {
      m.geometry.dispose()
      m.material.dispose()
    }
    trees.material.map?.dispose()
  }, [trees, haze])
  return (
    <group dispose={null}>
      <primitive object={trees} />
      <primitive object={haze} />
    </group>
  )
}
