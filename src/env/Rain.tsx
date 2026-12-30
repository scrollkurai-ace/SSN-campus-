import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, ShaderMaterial } from 'three'
import { env } from './envState'

const vertex = /* glsl */ `
attribute vec4 drop; // position in the box 0..1, and a 0..1 random
uniform vec3 uEye;
uniform float uTime, uAmount;
varying float vAlpha;
varying float vAlong;
const vec3 BOX = vec3(30.0, 18.0, 30.0);
void main() {
  vec3 wind = normalize(vec3(0.13, -1.0, 0.06));
  float speed = 8.5 + 3.0 * drop.w;
  vec3 at = mod(drop.xyz * BOX + wind * speed * uTime - uEye, BOX) - BOX * 0.5 + uEye;
  vec3 toEye = uEye - at;
  float range = length(toEye);
  vec3 side = normalize(cross(wind, toEye));
  // Never thinner than a pixel or so, which would shimmer; far drops fade instead.
  float width = max(0.007, range * 0.0011);
  at += side * position.x * width - wind * position.y * (0.35 + 0.3 * drop.w);
  vAlong = position.y;
  vAlpha = smoothstep(0.7, 2.0, range) * (1.0 - smoothstep(9.0, 15.0, range)) * step(drop.w, uAmount);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uAmount;
varying float vAlpha;
varying float vAlong;
void main() {
  gl_FragColor = vec4(uColor, vAlpha * 0.3 * min(1.0, uAmount * 2.0) * sin(vAlong * PI));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Falling streaks in a box that travels with the camera: one draw call, positions computed on the GPU. */
export function Rain({ count }: { count: number }) {
  const mesh = useRef<Mesh>(null)
  const { geometry, material } = useMemo(() => {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    const drops = new Float32Array(count * 4)
    for (let i = 0; i < drops.length; i++) drops[i] = Math.random()
    g.setAttribute('drop', new InstancedBufferAttribute(drops, 4))
    g.instanceCount = count
    const m = new ShaderMaterial({
      name: 'CampusRain',
      vertexShader: vertex,
      fragmentShader: `#include <common>\n${fragment}`,
      uniforms: {
        uEye: { value: env.sunDirection.clone() }, uTime: { value: 0 }, uAmount: { value: 0 }, uColor: { value: new Color() },
      },
      transparent: true, depthWrite: false, fog: false, side: DoubleSide,
    })
    return { geometry: g, material: m }
  }, [count])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame(({ camera }) => {
    if (!mesh.current) return
    const amount = env.rain * (1 - env.shelter)
    mesh.current.visible = amount > 0.001
    if (!mesh.current.visible) return
    const u = material.uniforms
    u.uAmount.value = amount
    u.uTime.value = env.elapsed % 3600
    u.uEye.value.setFromMatrixPosition(camera.matrixWorld)
    // Streaks catch the brightest part of the sky, and stay faintly visible at night.
    u.uColor.value.copy(env.cloud).multiplyScalar(1.7).addScalar(0.035)
  })

  return (
    <mesh ref={mesh} geometry={geometry} material={material} dispose={null} visible={false}
      frustumCulled={false} renderOrder={20} raycast={() => {}} />
  )
}
