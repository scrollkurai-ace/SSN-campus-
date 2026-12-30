import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, DataUtils,
  HalfFloatType, LinearFilter, Matrix3, Mesh, PMREMGenerator, type Points, RGBAFormat, Scene, ShaderMaterial,
  SphereGeometry, type WebGLCubeRenderTarget,
} from 'three'
import { LUT_H, LUT_W } from './atmosphere'
import { env } from './envState'
import type { QualityTier } from './quality'
import { BRIGHT_STARS } from './starCatalog'
import { LATITUDE } from './sun'

const skyVertex = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  vec4 clip = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
  gl_Position = clip.xyww; // always at the far plane, wherever the camera goes
}`

const skyFragment = /* glsl */ `
varying vec3 vDirection;
uniform sampler2D uTable;
uniform vec3 uSun, uMoon, uSunDisc, uCloud, uHorizon, uSkyMean, uGround;
uniform float uOvercast, uFog, uTime, uDark, uDiscs;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, amp = 0.55, total = 0.0;
  for (int i = 0; i < CLOUD_OCTAVES; i++) {
    sum += noise(p) * amp;
    total += amp;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    amp *= 0.5;
  }
  return sum / total;
}
vec3 skyAt(float up, vec2 flatDirection) {
  vec2 sunFlat = normalize(uSun.xz + vec2(1e-5, 0.0));
  float u = acos(clamp(dot(normalize(flatDirection + vec2(1e-5, 0.0)), sunFlat), -1.0, 1.0)) / PI;
  float v = sqrt(clamp(asin(clamp(up, 0.0, 1.0)) / (PI * 0.5), 0.0, 1.0));
  vec2 size = vec2(${LUT_W}.0, ${LUT_H}.0);
  return texture2D(uTable, (vec2(u, v) * (size - 1.0) + 0.5) / size).rgb;
}
void main() {
  vec3 dir = normalize(vDirection);
  float up = max(dir.y, 0.0);
  vec3 color = skyAt(up, dir.xz);

  float clear = 1.0 - uOvercast;
  float toSun = distance(dir, uSun);
  float disc = 1.0 - smoothstep(0.0095, 0.0125, toSun);
  float glow = exp(-toSun * 22.0) * 0.05 + exp(-toSun * 5.0) * 0.008;
  vec3 sunLight = uSunDisc * (disc * uDiscs + glow);

  // Moon: drawn about three times life size, lit from the real sun direction.
  vec3 moonLight = vec3(0.0);
  float toMoon = distance(dir, uMoon);
  if (uDark > 0.0 && toMoon < 0.12) {
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), uMoon));
    vec2 p = vec2(dot(dir, right), dot(dir, cross(uMoon, right))) / 0.0145;
    float r2 = dot(p, p);
    vec3 n = right * p.x + cross(uMoon, right) * p.y - uMoon * sqrt(max(0.0, 1.0 - r2));
    float lit = smoothstep(-0.08, 0.25, dot(n, uSun));
    float seas = smoothstep(0.42, 0.68, noise(p * 1.7 + 4.0) * 0.7 + noise(p * 4.0) * 0.3);
    float edge = 1.0 - smoothstep(0.9, 1.04, sqrt(r2));
    moonLight = vec3(1.0, 0.96, 0.87) * (1.0 - 0.3 * seas) * lit * edge * 0.95 * uDiscs;
    moonLight += vec3(0.5, 0.62, 0.85) * exp(-toMoon * 38.0) * 0.1;
    moonLight *= uDark;
  }

  // Fair-weather cloud wisps thicken into a full monsoon ceiling.
  vec2 plane = dir.xz / (up + 0.12) * 1.35 + uTime * vec2(0.0035, 0.0018);
  float shape = fbm(plane);
  float cover = mix(0.37, 1.0, uOvercast);
  float alpha = smoothstep(1.0 - cover, 1.22 - cover * 0.95, shape) * smoothstep(0.015, 0.2, up);
  alpha = max(alpha * mix(0.8, 1.0, uOvercast), uOvercast * 0.96);
  float relief = shape - fbm(plane + uSun.xz * 0.22);
  float forward = pow(max(0.0, 1.0 - toSun * 0.5), 6.0);
  vec3 fair = uSkyMean * 1.25 + uSunDisc * (0.03 + 0.045 * forward) * (1.0 + 1.8 * relief);
  vec3 storm = uCloud * (0.62 + 0.75 * shape) * mix(1.0, 0.86, up);
  color += sunLight * clear + moonLight * clear;
  color = mix(color, mix(fair, storm, uOvercast), alpha);

  // The horizon meets the scene fog, and ground fog fills the sky above it.
  float bank = max(uFog * exp(-up * 0.3), uOvercast * exp(-up * 9.0));
  color = mix(color, uHorizon, bank);

  // Reflections need lit ground below the horizon; the real view has the world there instead.
  // They also light everything in shade, where dust and bounced light leave far less blue than the dome shows.
  if (uDiscs < 0.5) color = mix(mix(color, vec3((color.r + color.g + color.b) / 3.0), 0.5), uGround, smoothstep(0.0, 0.06, -dir.y));

  gl_FragColor = vec4(max(color, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef TONE_MAPPING // drawing straight to the screen: hide banding in dark gradients
    gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  #endif
}`

const starVertex = /* glsl */ `
attribute vec2 star; // size, twinkle phase
attribute vec3 tint;
uniform mat3 uTurn;
uniform vec3 uMoon;
uniform float uTime, uScale, uOpacity;
varying vec3 vTint;
varying float vAlpha;
void main() {
  vec3 dir = uTurn * position;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.0)).xyww;
  float twinkle = 1.0 - 0.35 * (1.0 - clamp(dir.y, 0.0, 1.0)) * (0.5 + 0.5 * sin(uTime * (2.0 + star.y) + star.y * 40.0));
  vAlpha = uOpacity * twinkle * smoothstep(0.02, 0.3, dir.y) * step(0.016, distance(dir, uMoon));
  vTint = tint;
  gl_PointSize = star.x * uScale;
}`

const starFragment = /* glsl */ `
varying vec3 vTint;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = vAlpha * (1.0 - smoothstep(0.25, 1.0, d));
  if (a < 0.004) discard;
  gl_FragColor = vec4(vTint * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Repeatable pseudo-random numbers, so the sky is the same on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildStars(count: number): BufferGeometry {
  const random = seeded(2020)
  const total = count + BRIGHT_STARS.length
  const position = new Float32Array(total * 3)
  const star = new Float32Array(total * 2)
  const tint = new Float32Array(total * 3)
  for (let i = 0; i < total; i++) {
    const known = BRIGHT_STARS[i]
    const ra = known ? (known[0] / 12) * Math.PI : random() * Math.PI * 2
    const sinDec = known ? Math.sin((known[1] * Math.PI) / 180) : random() * 2 - 1
    const cosDec = Math.sqrt(1 - sinDec * sinDec)
    position.set([cosDec * Math.cos(ra), cosDec * Math.sin(ra), sinDec], i * 3)
    const brightness = known ? Math.min(1, Math.max(0.42, 1 - known[2] * 0.16)) : 0.08 + 0.34 * random() ** 3
    star.set([known ? 1.9 + brightness * 2.4 : 1.3 + brightness * 2, random() * 6], i * 2)
    const warmth = random()
    tint.set([brightness * (0.82 + 0.18 * warmth), brightness * 0.92, brightness * (1.02 - 0.2 * warmth)], i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('star', new BufferAttribute(star, 2))
  geometry.setAttribute('tint', new BufferAttribute(tint, 3))
  return geometry
}

/** Rotates equatorial star positions into world axes. */
function starTurn(angle: number, out: Matrix3): void {
  const lat = (LATITUDE * Math.PI) / 180
  const s = Math.sin(angle), c = Math.cos(angle), sl = Math.sin(lat), cl = Math.cos(lat)
  out.set(-s, c, 0, cl * c, cl * s, sl, sl * c, sl * s, -cl)
}

export function Sky({ tier }: { tier: QualityTier }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const points = useRef<Points>(null)

  const dome = useMemo(() => {
    const halves = new Uint16Array(LUT_W * LUT_H * 4)
    const texture = new DataTexture(halves, LUT_W, LUT_H, RGBAFormat, HalfFloatType)
    texture.minFilter = texture.magFilter = LinearFilter
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping
    const material = new ShaderMaterial({
      name: 'CampusSky',
      vertexShader: skyVertex,
      fragmentShader: `#include <common>\n${skyFragment}`,
      defines: { CLOUD_OCTAVES: tier.cloudOctaves },
      uniforms: {
        uTable: { value: texture },
        uSun: { value: env.sunDirection },
        uMoon: { value: env.moonDirection },
        uSunDisc: { value: env.sunDisc },
        uCloud: { value: env.cloud },
        uHorizon: { value: env.horizon },
        uSkyMean: { value: new Color() },
        uGround: { value: new Color() },
        uOvercast: { value: 0 }, uFog: { value: 0 }, uTime: { value: 0 }, uDark: { value: 0 }, uDiscs: { value: 1 },
      },
      side: BackSide,
      depthWrite: false,
      fog: false,
    })
    const mesh = new Mesh(new SphereGeometry(1, 32, 16), material)
    mesh.name = 'sky'
    mesh.frustumCulled = false
    mesh.renderOrder = 1000 // after other solid objects, so hidden sky pixels cost nothing
    mesh.raycast = () => {}
    return { halves, texture, material, mesh, version: -1 }
  }, [tier.cloudOctaves])

  const stars = useMemo(() => ({
    geometry: buildStars(tier.stars),
    material: new ShaderMaterial({
      name: 'CampusStars',
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: {
        uTurn: { value: new Matrix3() }, uMoon: { value: env.moonDirection },
        uTime: { value: 0 }, uScale: { value: 1 }, uOpacity: { value: 0 },
      },
      blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    }),
  }), [tier.stars])

  /** A private scene holding a second dome, captured now and then for reflections. */
  const probe = useMemo(() => {
    if (!tier.skyReflections) return null
    const world = new Scene()
    const mesh = new Mesh(dome.mesh.geometry, dome.material)
    mesh.frustumCulled = false
    world.add(mesh)
    return { world, pmrem: new PMREMGenerator(gl), target: null as WebGLCubeRenderTarget | null, due: 0, light: -1 }
  }, [tier.skyReflections, dome, gl])

  useEffect(() => () => {
    dome.mesh.geometry.dispose(); dome.material.dispose(); dome.texture.dispose()
  }, [dome])
  useEffect(() => () => { stars.geometry.dispose(); stars.material.dispose() }, [stars])
  useEffect(() => () => {
    if (!probe) return
    if (scene.environment === probe.target?.texture) scene.environment = null
    probe.target?.dispose()
    probe.pmrem.dispose()
  }, [probe, scene])

  useFrame(() => {
    const u = dome.material.uniforms
    if (dome.version !== env.skyVersion) {
      const { data } = env.sky
      for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
        dome.halves[j] = DataUtils.toHalfFloat(data[i])
        dome.halves[j + 1] = DataUtils.toHalfFloat(data[i + 1])
        dome.halves[j + 2] = DataUtils.toHalfFloat(data[i + 2])
        dome.halves[j + 3] = 15360 // 1.0 as a half float
      }
      dome.texture.needsUpdate = true
      dome.version = env.skyVersion
    }
    u.uSkyMean.value.setRGB(env.sky.mean[0], env.sky.mean[1], env.sky.mean[2])
    u.uOvercast.value = env.overcast
    u.uFog.value = env.fog
    u.uTime.value = env.elapsed
    u.uDark.value = 1 - Math.min(1, Math.max(0, (env.sunAltitude + 0.12) / 0.2))

    const s = stars.material.uniforms
    s.uOpacity.value = env.starlight
    if (points.current) points.current.visible = env.starlight > 0
    if (env.starlight > 0) {
      s.uTime.value = env.elapsed % 3600
      s.uScale.value = gl.getPixelRatio()
      starTurn(env.siderealAngle, s.uTurn.value)
    }

    if (!probe) return
    // Recapture only when the light has visibly changed, and at most every two seconds.
    const light = env.horizon.g + env.cloud.g * 2 + env.sunAltitude * 0.6 + env.overcast
    if (env.elapsed >= probe.due && Math.abs(light - probe.light) > 0.03) {
      u.uGround.value.copy(env.ambientGround).multiplyScalar(1 / Math.PI)
      u.uDiscs.value = 0 // the directional light already supplies the sun highlight
      const next = probe.pmrem.fromScene(probe.world, 0, 0.1, 10)
      u.uDiscs.value = 1
      scene.environment = next.texture
      probe.target?.dispose()
      probe.target = next
      probe.due = env.elapsed + 2
      probe.light = light
    }
  })

  return (
    <>
      <primitive object={dome.mesh} dispose={null} />
      <points
        ref={points} geometry={stars.geometry} material={stars.material} dispose={null}
        frustumCulled={false} renderOrder={-10} raycast={() => {}}
      />
    </>
  )
}
