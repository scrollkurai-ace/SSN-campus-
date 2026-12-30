/**
 * Shared materials. Each is created the first time it is asked for and then reused everywhere,
 * so asking for the same key in a hundred buildings still costs one program and one texture.
 *
 * Mapping is in metres: one UV unit is one metre, and each texture carries its own repeat.
 * Batch writes such UVs for you. If you make a mesh by hand, use `metricBox()` or write metric UVs.
 */
import * as THREE from 'three'
import { forgetSurfaces, surface } from './surfaces'
import { DRAW, type SurfaceName } from './textures'

/** Uniforms shared by every kit material. Prefer the setters below to writing these directly. */
export const kitUniforms = {
  /** Seconds, for wind, flag, fans and water. Animated kit components keep it running. */
  uTime: { value: 0 },
  /** 0 by day, 1 at full night. Drives window glow and lamp heads. */
  uNight: { value: 0 },
  /** Share of windows that light up at night, 0 to 1. */
  uLit: { value: 0.6 },
  /** Sky colours that glass and water pretend to reflect (linear). */
  uSkyTop: { value: new THREE.Color('#6f9fd0') },
  uSkyLow: { value: new THREE.Color('#dfe6e6') },
  /** Wind strength; 1 is a light breeze. */
  uWind: { value: 1 },
  /** Rain on ground and walls: x for surfaces always outdoors, y for ones also used inside. */
  uWet: { value: new THREE.Vector2() },
  /** 1 while the player is under a roof: polished floors then mirror a room instead of the sky. */
  uRoom: { value: 0 },
}

/** Fades every window and street lamp between day (0) and night (1). Cheap: call it each frame if you like. */
export function setKitNight(night: number): void {
  const n = Math.min(1, Math.max(0, night))
  kitUniforms.uNight.value = n
  for (const m of [cache.get('lampGlow'), cache.get('lampGlow+c')]) if (m) (m as THREE.MeshStandardMaterial).emissiveIntensity = lamp(n)
}
const lamp = (n: number) => 0.05 + n * 3

/** Tells glass and water what sky to reflect. Pass the sky's zenith and horizon colours. */
export function setKitSky(top: THREE.ColorRepresentation, horizon: THREE.ColorRepresentation): void {
  kitUniforms.uSkyTop.value.set(top)
  kitUniforms.uSkyLow.value.set(horizon)
}

/** Wind strength for trees and the flag: 0 still, 1 breeze, 2 storm. */
export function setKitWind(strength: number): void {
  kitUniforms.uWind.value = strength
}

/**
 * How soaked the outdoors is, 0 to 1: ground and walls darken, flat paving turns glossy and puddles form.
 * `sheltered` is 1 while the player is under a roof; concrete and acrylic, which floors also use, stay dry then,
 * and polished floors reflect a room.
 */
export function setKitWet(wet: number, sheltered = 0): void {
  kitUniforms.uWet.value.set(wet, wet * (1 - sheltered))
  kitUniforms.uRoom.value = sheltered
}

type Edit = [chunk: string, code: string]
interface Patch {
  key: string
  pars?: string
  vertex?: Edit[]
  fragment?: Edit[]
}

const WORLD: Edit = ['project_vertex', `
  vec4 kitW = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    kitW = instanceMatrix * kitW;
  #endif
  vKitW = ( modelMatrix * kitW ).xyz;
  vKitUv = uv;`]

const PARS = `
  varying vec3 vKitW;
  varying vec2 vKitUv;
  uniform float uTime, uNight, uLit, uWind, uRoom;
  uniform vec3 uSkyTop, uSkyLow;
  uniform vec2 uWet;
  float kitHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float kitNoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( kitHash( i ), kitHash( i + vec2( 1, 0 ) ), f.x ), mix( kitHash( i + vec2( 0, 1 ) ), kitHash( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
  vec3 kitSky( vec3 r ) {
    return r.y > 0.0 ? mix( uSkyLow, uSkyTop, smoothstep( 0.0, 0.55, r.y ) ) : mix( uSkyLow, uSkyLow * vec3( 0.36, 0.38, 0.33 ), smoothstep( 0.0, -0.25, r.y ) );
  }`

/** Appends code after the named shader chunks and shares the kit uniforms. */
function patch<M extends THREE.Material>(m: M, p: Patch): M {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, kitUniforms)
    const apply = (src: string, edits: Edit[] = []) => edits.reduce((a, [chunk, code]) => a.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`), src)
    s.vertexShader = `${PARS}${p.pars ?? ''}\n` + apply(s.vertexShader, [...(p.vertex ?? []), WORLD])
    s.fragmentShader = `${PARS}${p.pars ?? ''}\n` + apply(s.fragmentShader, p.fragment)
  }
  m.customProgramCacheKey = () => `kit-${p.key}`
  return m
}

/** Which uWet channel a surface reads, and whether puddles stand on it. */
interface Rain { channel: 'x' | 'y'; puddles: boolean }
const OPEN: Rain = { channel: 'x', puddles: true }
const EITHER: Rain = { channel: 'y', puddles: true }
const SOAKS: Rain = { channel: 'x', puddles: false }

/** Runs once the normal is known, so only surfaces that face up get the film of water. */
const rain = ({ channel, puddles }: Rain): Edit => ['normal_fragment_maps', `
    if ( uWet.${channel} > 0.0 ) {
      float up = smoothstep( 0.6, 0.95, inverseTransformDirection( nonPerturbedNormal, viewMatrix ).y );
      diffuseColor.rgb *= 1.0 - uWet.${channel} * mix( 0.2, 0.36, up );
      ${puddles ? `float pool = up * smoothstep( 0.56, 0.7, kitNoise( vKitW.xz * 0.42 ) * 0.7 + kitNoise( vKitW.xz * 1.9 ) * 0.3 ) * smoothstep( 0.35, 1.0, uWet.${channel} );
      roughnessFactor = mix( roughnessFactor * ( 1.0 - 0.45 * up * uWet.${channel} ), 0.06, pool );
      diffuseColor.rgb *= 1.0 - 0.35 * pool;
      normal = normalize( mix( normal, nonPerturbedNormal, pool ) );` : ''}
    }`]

/** Large, slow brightness drift so tiled surfaces do not look stamped. */
const drift = (scale: number, amount: number, wet: Rain): Patch => ({
  key: `drift${scale}-${amount}-${wet.channel}${wet.puddles}`,
  fragment: [['color_fragment', `
    {
      vec2 q = vKitW.xz * ${scale.toFixed(4)} + vKitW.y * vec2( 0.71, 0.53 ) * ${scale.toFixed(4)};
      diffuseColor.rgb *= 1.0 + ${amount.toFixed(3)} * ( kitNoise( q ) * 0.65 + kitNoise( q * 3.7 ) * 0.35 - 0.5 );
    }`], rain(wet)],
})

/**
 * Polished stone. Where the room around the player has been captured (src/env/roomShader.ts) the floor mirrors that, and
 * `strength` only lifts it. Until then, and on low quality, it mirrors imaginary pale walls, streaked lengthways as windows
 * and doorways are in a shiny floor, at the brightness of the light around it. Fresnel is three's own.
 */
const polish = (strength: number): Patch => ({
  key: `polish${strength}`,
  pars: '\n#define ROOM_MIRROR',
  fragment: [['lights_fragment_maps', `
    #ifdef CAMPUS_ROOM
      float mirrored = roomShare;
      radiance *= 1.0 + mirrored * ${(strength * 0.5).toFixed(2)};
    #else
      float mirrored = 0.0;
    #endif
    if ( uRoom > 0.0 && mirrored < 1.0 ) {
      vec3 r = reflect( normalize( vKitW - cameraPosition ), inverseTransformDirection( normal, viewMatrix ) );
      vec2 way = r.xz / max( length( r.xz ), 0.001 );
      float streak = kitNoise( way * 7.0 + 20.0 ) * 0.6 + kitNoise( way * 17.0 + 60.0 ) * 0.4;
      float wall = mix( 0.45, 0.9, smoothstep( 0.0, 0.18, r.y ) ) * mix( 1.0, 0.35 + 1.3 * streak, smoothstep( 0.8, 0.4, r.y ) );
      radiance += ( 1.0 - mirrored ) * uRoom * irradiance * RECIPROCAL_PI * vec3( 1.0, 0.97, 0.92 ) * wall * ${strength.toFixed(2)};
    }`]],
})

const grassPatch: Patch = {
  key: 'grass',
  fragment: [['color_fragment', `
    {
      float a = kitNoise( vKitW.xz * 0.045 ), b = kitNoise( vKitW.xz * 0.21 + 9.0 ), c = kitNoise( vKitW.xz * 1.3 );
      float dry = smoothstep( 0.35, 0.8, a * 0.55 + b * 0.45 );
      // Blurred colour from a turned, larger copy hides the tile without drawing giant blades.
      vec3 other = texture2D( map, mat2( 0.31, 0.22, -0.22, 0.31 ) * vMapUv, 3.5 ).rgb;
      diffuseColor.rgb = mix( diffuseColor.rgb, other, 0.35 );
      diffuseColor.rgb *= mix( vec3( 0.76, 0.85, 0.52 ), vec3( 1.2, 1.03, 0.8 ), dry ) * ( 0.8 + 0.4 * c );
    }`], rain(SOAKS)],
}

const glassPatch: Patch = {
  key: 'glass',
  fragment: [['emissivemap_fragment', `
    {
      vec3 toEye = cameraPosition - vKitW;
      float dist = length( toEye );
      vec3 v = toEye / dist;
      vec3 n = inverseTransformDirection( normal, viewMatrix );
      float fres = pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 3.0 );
      if ( gl_FrontFacing ) {
        // Outside: a teal mirror that turns solid with distance, so an unmounted interior never shows.
        vec3 r = reflect( -v, n );
        r.xz += ( kitHash( vec2( floor( vKitUv.x ), 3.0 ) ) - 0.5 ) * 0.05;
        totalEmissiveRadiance += kitSky( r ) * ( 0.05 + 0.45 * fres ) * ( 1.0 - 0.9 * uNight );
        float h = kitHash( vec2( floor( vKitUv.x ), 1.0 ) );
        // By day some rooms have a pale blind part-way down, and the rest darken towards the floor.
        float drop = step( 0.72, h ) * smoothstep( 0.0, 0.015, clamp( vKitUv.y, 0.0, 1.0 ) - 0.25 - 0.6 * fract( h * 31.0 ) );
        float deep = 0.45 + 0.75 * kitHash( vec2( floor( vKitUv.x ), 7.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb * deep * ( 0.55 + 0.5 * clamp( vKitUv.y, 0.0, 1.0 ) ), vec3( 0.2, 0.3, 0.29 ), drop * 0.6 );
        float on = uNight * step( h, uLit );
        vec2 f = vec2( fract( vKitUv.x ), clamp( vKitUv.y, 0.0, 1.0 ) );
        float blind = h < 0.12 ? step( 0.45, f.y ) * 0.7 + 0.3 : 1.0;
        float room = ( 0.25 + 0.75 * f.y * f.y ) * ( 0.75 + 0.25 * kitNoise( vec2( f.x * 5.0 + h * 90.0, f.y * 2.0 ) ) );
        vec3 warm = mix( vec3( 1.0, 0.6, 0.27 ), vec3( 0.72, 0.86, 1.0 ), step( 0.78, fract( h * 13.7 ) ) ) * ( 0.55 + 0.45 * fract( h * 57.3 ) );
        totalEmissiveRadiance += warm * room * blind * on * mix( 0.3, 0.95, smoothstep( 2.0, 14.0, dist ) );
        diffuseColor.a = clamp( mix( 0.6, 0.97, smoothstep( 3.0, 16.0, dist ) ) + fres * 0.3, 0.0, 1.0 );
      } else {
        // Inside: nearly clear.
        diffuseColor.a = 0.1 + 0.35 * fres;
      }
    }`]],
}

const jaliPatch: Patch = {
  key: 'jali',
  // Near: a crisp cut-out. Far: where the holes shrink below a pixel, fade to a solid mix instead of shimmering.
  fragment: [
    ['map_fragment', `
    {
      vec2 px = vMapUv * 512.0;
      vec2 dx = dFdx( px ), dy = dFdy( px );
      float lod = 0.5 * log2( max( max( dot( dx, dx ), dot( dy, dy ) ), 1e-8 ) );
      float far = smoothstep( 2.6, 4.6, lod );
      float a = diffuseColor.a;
      float grainN = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      // After dark a lit window behind would sparkle through the dither, so the fade starts at once.
      if ( a < 0.5 && far <= mix( grainN * 0.98 + 0.01, 0.01, smoothstep( 0.0, 0.25, uNight ) ) ) discard;
      vec3 hole = mix( vec3( 0.035, 0.075, 0.085 ), vec3( 0.42, 0.3, 0.16 ), uNight * 0.08 );
      diffuseColor = vec4( mix( hole, diffuseColor.rgb, mix( step( 0.5, a ), a, far ) ), 1.0 );
      kitHole = far * ( 1.0 - a );
    }`],
    ['emissivemap_fragment', 'totalEmissiveRadiance += vec3( 1.0, 0.72, 0.4 ) * kitHole * uNight * 0.025;'],
  ],
  pars: 'float kitHole = 0.0;',
}

const swayPatch: Patch = {
  key: 'sway',
  vertex: [['begin_vertex', `
    {
      vec3 o = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
      #ifdef USE_INSTANCING
        o += instanceMatrix[ 3 ].xyz;
      #endif
      float h = max( 0.0, position.y - 0.4 );
      float amp = uWind * 0.0022 * h * min( h, 8.0 );
      transformed.x += amp * ( sin( uTime * 1.1 + o.x * 0.35 + position.y * 0.3 ) + 0.4 * sin( uTime * 3.3 + position.z * 1.7 + o.z ) );
      transformed.z += amp * 0.7 * sin( uTime * 0.9 + o.z * 0.4 + position.x * 0.5 );
    }`]],
  fragment: [
    ['map_fragment', `
    {
      vec2 px = vMapUv * 1024.0;
      float lod = 0.5 * log2( max( dot( dFdx( px ), dFdx( px ) ), dot( dFdy( px ), dFdy( px ) ) ) + 1e-8 );
      diffuseColor.a *= 1.0 + max( 0.0, lod ) * 0.3;
    }`],
    // Leaves are lit as one soft crown: ignore which side of the card faces us.
    ['normal_fragment_begin', 'normal = normalize( vNormal );'],
    // Daylight that filters through the crown, so undersides stay green.
    ['emissivemap_fragment', 'totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.2, 0.22, 0.1 ) * ( 1.0 - uNight );'],
  ],
}

const spinPatch: Patch = {
  key: 'spin',
  pars: `
  mat2 kitSpin( float phase ) { float a = uTime * 11.0 + phase; float s = sin( a ), c = cos( a ); return mat2( c, s, -s, c ); }`,
  vertex: [
    ['beginnormal_vertex', `
      float kitPhase = 0.0;
      #ifdef USE_INSTANCING
        kitPhase = instanceMatrix[ 3 ].x + instanceMatrix[ 3 ].z;
      #endif
      kitPhase += uv.x + uv.y;
      objectNormal.xz = kitSpin( kitPhase ) * objectNormal.xz;`],
    // Each vertex carries its hub in uv, so fans baked into a larger batch still turn on their own axis.
    ['begin_vertex', 'transformed.xz = uv + kitSpin( kitPhase ) * ( transformed.xz - uv );'],
  ],
}

const flagPatch: Patch = {
  key: 'flag',
  pars: `
  // Displacement out of the flag's plane and its slope along the fly; k is 0 at the hoist and 1 at the free end.
  vec2 kitWave( vec2 q ) {
    float g = 0.35 + 0.65 * min( uWind, 1.6 ), p = q.x * 8.5 - uTime * 4.6 + q.y * 1.1;
    float a = 0.13 * g * q.x;
    return vec2( a * sin( p ) + 0.05 * q.x * sin( uTime * 1.7 ), a * 8.5 * cos( p ) + 0.13 * g * sin( p ) );
  }`,
  vertex: [
    ['beginnormal_vertex', 'objectNormal = normalize( vec3( -kitWave( uv ).y, 0.0, 1.0 ) );'],
    ['begin_vertex', `
      transformed.z += kitWave( uv ).x * position.x / max( uv.x, 0.001 );
      transformed.y -= uv.x * uv.x * 0.05 * position.x / max( uv.x, 0.001 );`],
  ],
}

const waterPatch: Patch = {
  key: 'water',
  pars: `
  float kitRipple( vec2 p ) { return kitNoise( p * 2.2 + uTime * vec2( 0.35, 0.22 ) ) + 0.5 * kitNoise( p * 5.3 - uTime * vec2( 0.4, 0.5 ) ); }`,
  fragment: [
    ['color_fragment', `
      float caust = 1.0 - abs( kitRipple( vKitW.xz * 1.4 ) - 0.75 ) * 2.6;
      diffuseColor.rgb += vec3( 0.12, 0.2, 0.2 ) * smoothstep( 0.55, 1.0, caust ) * ( 1.0 - 0.85 * smoothstep( 8.0, 40.0, distance( cameraPosition, vKitW ) ) );`],
    ['normal_fragment_maps', `
      {
        vec2 q = vKitW.xz; float e = 0.05, h0 = kitRipple( q );
        vec3 wn = normalize( vec3( ( h0 - kitRipple( q + vec2( e, 0 ) ) ) * 0.35, 1.0, ( h0 - kitRipple( q + vec2( 0, e ) ) ) * 0.35 ) );
        normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz );
      }`],
    ['emissivemap_fragment', `
      {
        vec3 v = normalize( cameraPosition - vKitW ), n = inverseTransformDirection( normal, viewMatrix );
        float fres = pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 4.0 );
        totalEmissiveRadiance += kitSky( reflect( -v, n ) ) * ( 0.03 + 0.6 * fres ) * ( 1.0 - 0.85 * uNight );
        diffuseColor.a = mix( diffuseColor.a, 1.0, fres );
      }`],
  ],
}

/**
 * Light thrown on the ground by a lamp. It multiplies what is already drawn, so paving, grass and shoes all
 * brighten by their own colour, and it costs no real light.
 */
const makePool = () => new THREE.ShaderMaterial({
  uniforms: { uNight: kitUniforms.uNight },
  vertexShader: `
  varying vec2 vPool;
  void main() {
    vPool = uv * 2.0 - 1.0;
    #include <begin_vertex>
    #include <project_vertex>
  }`,
  fragmentShader: `
  uniform float uNight;
  varying vec2 vPool;
  void main() {
    float d = min( 1.0, length( vPool ) );
    float fall = ( 1.0 - d * d ) * ( 1.0 - d * d ) * uNight;
    // Straight to the screen the target is already display-encoded; into the effect chain it is linear light.
    #ifdef TONE_MAPPING
      gl_FragColor = vec4( vec3( 1.0, 0.66, 0.2 ) * fall, 1.0 );
    #else
      gl_FragColor = vec4( vec3( 5.0, 3.0, 0.9 ) * fall, 1.0 );
    #endif
  }`,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
  transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
})

type StdOpts = THREE.MeshStandardMaterialParameters
interface Spec {
  /** metric: 1 UV = 1 m. pane: 0..1 per pane plus a pane number. keep: the geometry's own UVs. hub: x and z of the frame it was built in. */
  uv: 'metric' | 'pane' | 'keep' | 'hub'
  cast: boolean
  receive: boolean
  make: () => THREE.Material
}

const std = (o: () => StdOpts, p?: Patch, flags: Partial<Spec> = {}): Spec => ({
  uv: 'metric', cast: true, receive: true, ...flags,
  make: () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o() })
    return p ? patch(m, p) : m
  },
})

/** Textures by name; each is asked for when its material is first made. */
const tx = Object.fromEntries((Object.keys(DRAW) as SurfaceName[]).map((n) => [n, () => surface(n)])) as Record<SurfaceName, () => ReturnType<typeof surface>>

const ground: Partial<Spec> = { cast: false }
/** Untextured: no metre UVs needed. */
const flat: Partial<Spec> = { uv: 'keep' }

const SPECS = {
  /** Red brick, 230 x 75 mm with mortar and relief. */
  brick: std(() => ({ ...tx.brick(), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.86, metalness: 0.0 }), drift(0.11, 0.24, SOAKS)),
  /** Off-white pierced screen. Use it on flat quads; Batch.jali() fits whole rosettes to a panel. */
  jali: std(() => ({ ...tx.jali(), color: '#d6c8ac', alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }), jaliPatch),
  // Glass is drawn in one pass: three's usual two swap the front and back that glassPatch tells apart, and cost a second draw.
  /** Teal facade glass. Front face mirrors and glows at night; from behind it is nearly clear. Use Batch.pane(). */
  glass: std(() => ({ color: '#17525e', roughness: 0.16, metalness: 0.12, transparent: true, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true }), glassPatch, { uv: 'pane', cast: false, receive: false }),
  /** Clear glass for doors, railings and interior partitions. */
  clearGlass: std(() => ({ color: '#bcd8d6', roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), undefined, { uv: 'keep', cast: false, receive: false }),
  /** Cream stone cladding in 0.9 x 0.45 m slabs. */
  stone: std(() => ({ ...tx.stone(), roughness: 0.78, metalness: 0.0 }), drift(0.13, 0.12, SOAKS)),
  /** Pale concrete; tint it for grey bands and roof decks. */
  concrete: std(() => ({ map: tx.concrete().map, roughness: 0.84, metalness: 0.0 }), drift(0.17, 0.22, EITHER)),
  /** Painted structural steel, mid grey. */
  steel: std(() => ({ color: '#6e767d', roughness: 0.36, metalness: 0.68 }), undefined, flat),
  /** Bright metal: chrome legs, rods, poles. */
  chrome: std(() => ({ color: '#c9ced2', roughness: 0.24, metalness: 0.8 }), undefined, flat),
  /** Pinkish block paving with grey cross-bands every 6 m of v. Best on roadStrip(). */
  road: std(() => ({ ...tx.road(), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.84, metalness: 0.0 }), drift(0.09, 0.16, OPEN), ground),
  /** Pale approach paving with dark stripes along v. */
  approach: std(() => ({ ...tx.approach(), roughness: 0.82, metalness: 0.0 }), drift(0.1, 0.12, OPEN), ground),
  /** Court slabs with scattered dark granite rectangles. */
  court: std(() => ({ ...tx.court(), roughness: 0.7 }), drift(0.1, 0.1, OPEN), ground),
  grass: std(() => ({ ...tx.grass(), roughness: 0.9, metalness: 0.0 }), grassPatch, ground),
  /** Bare, dusty ground. */
  earth: std(() => ({ ...tx.earth(), roughness: 0.9, metalness: 0.0 }), drift(0.08, 0.25, OPEN), ground),
  asphalt: std(() => ({ ...tx.asphalt(), roughness: 0.88, metalness: 0.0 }), drift(0.08, 0.2, OPEN), ground),
  /** Speckled grey polished floor (hostel corridors). */
  granite: std(() => ({ ...tx.granite(), roughness: 0.2 }), polish(2), ground),
  /** Polished beige-brown stone (reception). */
  marble: std(() => ({ ...tx.marble(), roughness: 0.16 }), polish(2.1), ground),
  /** Beige 0.6 m tile (hostel rooms). */
  floorTile: std(() => ({ ...tx.floorTile(), roughness: 0.34 }), polish(1.4), ground),
  /** Grey chevron mess floor. */
  messFloor: std(() => ({ ...tx.messFloor(), roughness: 0.42 }), polish(1), ground),
  /** Pale planks along v; tint it for darker woods. */
  timber: std(() => ({ ...tx.timber(), roughness: 0.76, metalness: 0.0 })),
  /** Painted wall, white; tint it. */
  plaster: std(() => ({ ...tx.plaster(), roughness: 0.85, metalness: 0.0 })),
  /** Library carpet: grey with lime squares. */
  carpet: std(() => ({ ...tx.carpet(), roughness: 1 }), undefined, ground),
  /** Plain woven cloth; tint it for curtains, upholstery and plain carpet. */
  fabric: std(() => ({ map: tx.weave().map, roughness: 1, side: THREE.DoubleSide })),
  /** Acrylic court surface or rubber tile, white; tint it. */
  acrylic: std(() => ({ map: tx.acrylic().map, roughness: 0.9 }), drift(0.12, 0.1, EITHER), ground),
  /** Painted lines, lifted above the surface below. */
  line: std(() => ({ color: '#f4f4ef', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), undefined, { uv: 'keep', cast: false }),
  /** Rippling pool or fountain water with subtle specular highlights. */
  water: std(() => ({ color: '#2b8fb8', roughness: 0.18, metalness: 0.12, transparent: true, opacity: 0.88 }), waterPatch, { cast: false }),
  /** Flat paint or laminate, white; tint it. The default for small multi-coloured things. */
  paint: std(() => ({ color: '#ffffff', roughness: 0.72, metalness: 0.0 }), undefined, flat),
  /** Moulded plastic, white, double-sided; tint it. */
  plastic: std(() => ({ color: '#ffffff', roughness: 0.38, side: THREE.DoubleSide }), undefined, flat),
  /** Car paint, white; tint it. */
  gloss: std(() => ({ color: '#ffffff', roughness: 0.22, metalness: 0.15 }), undefined, flat),
  /** Always-on lamp surface: tube lights, screens. */
  light: std(() => ({ color: '#ffffff', emissive: '#fff4e2', emissiveIntensity: 1.6 }), undefined, { uv: 'keep', cast: false, receive: false }),
  /** Lamp heads that come on with setKitNight(). */
  lampGlow: std(() => ({ color: '#e8e4da', emissive: '#ffd9a0', emissiveIntensity: lamp(kitUniforms.uNight.value) }), undefined, { uv: 'keep', cast: false, receive: false }),
  /** Pool of lamplight for a flat quad just above the ground; nothing by day. Street lamps carry their own. */
  lampPool: { uv: 'keep', cast: false, receive: false, make: makePool } as Spec,
  /** Dense clipped leaves on a solid. */
  hedge: std(() => ({ ...tx.hedge(), roughness: 1 }), drift(0.4, 0.4, SOAKS)),
  /** Plant atlas with wind; see FOLIAGE. */
  foliage: {
    uv: 'keep', cast: true, receive: true,
    make: () => patch(new THREE.MeshLambertMaterial({ map: tx.foliage().map, alphaTest: 0.42, side: THREE.DoubleSide }), swayPatch),
  } as Spec,
  books: std(() => ({ ...tx.books(), roughness: 0.85 }), undefined, { uv: 'keep', cast: false }),
  solar: std(() => ({ ...tx.solar(), roughness: 0.18, metalness: 0.2 }), undefined, { uv: 'keep' }),
  /** Waving flag cloth: UV 0..1, hoist at x = 0. */
  flag: std(() => ({ ...tx.flag(), roughness: 0.9, side: THREE.DoubleSide }), flagPatch, { uv: 'keep' }),
  /** Paint that spins about the y axis of the `at()` frame it is built in. */
  fanBlade: std(() => ({ color: '#ffffff', roughness: 0.5, side: THREE.DoubleSide }), spinPatch, { uv: 'hub' }),
} satisfies Record<string, Spec>

/** Every material key the kit knows. */
export type MatKey = keyof typeof SPECS
export const MATERIAL_KEYS = Object.keys(SPECS) as MatKey[]

/** Mapping and shadow defaults of a material, readable without creating it. */
export const matInfo = (key: MatKey): Readonly<Omit<Spec, 'make'>> => SPECS[key]

const cache = new Map<string, THREE.Material>()

/**
 * The shared material for a key. Never mutate or dispose it.
 * Pass `tinted` only for geometry that has a `color` attribute; without one it renders black.
 */
export function getMaterial(key: MatKey, tinted = false): THREE.Material {
  const id = tinted ? `${key}+c` : key
  let m = cache.get(id)
  if (!m) {
    m = SPECS[key].make()
    m.name = `kit:${id}`
    m.vertexColors = tinted
    // By default only back faces cast, and a ceiling's underside is too close to the wall below it to stop sun leaking in.
    m.shadowSide = THREE.DoubleSide
    cache.set(id, m)
  }
  return m
}

/** Frees every kit material and texture. Only for tearing the whole scene down. */
export function disposeKitMaterials(): void {
  if (!cache.size) return
  for (const m of cache.values()) {
    const s = m as THREE.MeshStandardMaterial
    s.map?.dispose()
    s.normalMap?.dispose()
    m.dispose()
  }
  cache.clear()
  forgetSurfaces()
}
