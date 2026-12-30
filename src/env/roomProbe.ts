import {
  Camera, ClampToEdgeWrapping, Color, Data3DTexture, DataUtils, DepthTexture, type FogExp2, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter,
  NoBlending, PerspectiveCamera, PlaneGeometry, RedFormat, RGBAFormat, type Scene, ShaderMaterial, SRGBColorSpace, Vector3,
  WebGL3DRenderTarget, WebGLCubeRenderTarget, type WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { composer, env } from './envState'
import { FIELD, FIELD_BYTES } from './roomField'
import { VOLUME } from './roomShader'

/** One captured place and everything the shaders need to light the space around it. */
export interface RoomMaps {
  cube: WebGLCubeRenderTarget | null
  light: WebGL3DRenderTarget | null
  walls: Data3DTexture
}

const NEAR = 0.06, FAR = 500
/** What the open sky counts as, and the most any surface may be away. */
const OPEN = 60
/** Surfels per cube face edge. */
const S = 16
/** Texture edge of the first, coarse look round, taken only to work out the soft light. */
const ROUGH = 48

/** Forward and up for each cube face, in GL order. */
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => ({
  fwd: new Vector3(x, y, z), up: y ? new Vector3(0, 0, -y) : new Vector3(0, 1, 0),
}))

const DIR = /* glsl */ `
vec3 faceDir( int face, vec2 q ) { // q in -1..1, GL cube map layout
  return face == 0 ? vec3( 1.0, - q.y, - q.x ) : face == 1 ? vec3( - 1.0, - q.y, q.x ) : face == 2 ? vec3( q.x, 1.0, q.y )
    : face == 3 ? vec3( q.x, - 1.0, - q.y ) : face == 4 ? vec3( q.x, - q.y, 1.0 ) : vec3( - q.x, - q.y, - 1.0 );
}`
/** Distance along d, from the 1 / depth that the cube map holds. */
const FAR_AWAY = /* glsl */ `
float far( vec3 d, float a ) { vec3 m = abs( d ); return length( d ) / ( a * max( m.x, max( m.y, m.z ) ) ); }`
const VERTEX = 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }'
const pass = (fragmentShader: string, uniforms: Record<string, unknown>) => new ShaderMaterial({
  glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: `precision highp sampler3D;\nprecision highp samplerCube;\n${fragmentShader}`,
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
  depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
})

/** Turns one square view into a cube face: linear light, with 1 / depth in alpha. */
const copyFace = () => pass(`
uniform sampler2D uColor; uniform highp sampler2D uDepth;
uniform vec3 uFwd, uUp, uSpan; uniform int uFace; uniform float uSize; uniform bool uEncoded;
out vec4 o;
${DIR}
void main() {
  vec3 d = faceDir( uFace, gl_FragCoord.xy / uSize * 2.0 - 1.0 ), right = cross( uFwd, uUp );
  vec2 at = 0.5 + 0.5 * vec2( dot( d, right ), dot( d, uUp ) ) / dot( d, uFwd );
  vec3 c = max( texture( uColor, at ).rgb, 0.0 );
  if ( uEncoded ) c = mix( pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), c / 12.92, lessThanEqual( c, vec3( 0.04045 ) ) );
  float z = uSpan.x * uSpan.y / ( uSpan.y - texture( uDepth, at ).r * ( uSpan.y - uSpan.x ) );
  o = vec4( min( c, 14.0 ), 1.0 / min( z, uSpan.z ) );
}`, { uColor: null, uDepth: null, uFwd: new Vector3(), uUp: new Vector3(), uSpan: new Vector3(NEAR, FAR, OPEN), uFace: 0, uSize: 1, uEncoded: true })

/**
 * The coarse look as a list of glowing patches: colour and distance, then the way each faces and its area.
 * What lies beyond the room's box counts as light in the opening it is seen through.
 */
const makePatches = () => pass(`
uniform samplerCube uCube; uniform vec3 uLo, uHi;
layout( location = 0 ) out vec4 oLight; layout( location = 1 ) out vec4 oFace;
${DIR}
${FAR_AWAY}
vec3 hit( vec3 d, out vec3 light ) {
  vec4 c = textureLod( uCube, d, 1.0 );
  vec3 n = normalize( d ), wall = max( uLo / n, uHi / n );
  float edge = min( wall.x, min( wall.y, wall.z ) );
  light = min( c.rgb, 6.0 );
  return n * min( far( d, c.a ), edge );
}
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  int face = at.x / ${S};
  vec2 q = ( vec2( at.x % ${S}, at.y ) + 0.5 ) / ${S}.0 * 2.0 - 1.0;
  vec3 light, other;
  vec3 p = hit( faceDir( face, q ), light );
  float e = q.x > 0.0 ? - 0.13 : 0.13, g = q.y > 0.0 ? - 0.13 : 0.13;
  vec3 n = cross( hit( faceDir( face, q + vec2( e, 0.0 ) ), other ) - p, hit( faceDir( face, q + vec2( 0.0, g ) ), other ) - p );
  n = dot( n, n ) > 1e-12 ? normalize( n ) : - normalize( p );
  if ( dot( n, p ) > 0.0 ) n = - n;
  float r = length( p ), solid = 4.0 / float( ${S * S} ) * pow( 1.0 + dot( q, q ), - 1.5 );
  oLight = vec4( light, r );
  oFace = vec4( n, solid * r * r / max( 0.2, dot( n, - p ) / r ) );
}`, { uCube: null, uLo: new Vector3(), uHi: new Vector3() })

/** Gathers the patches at every point of a coarse grid: mean light all round, and which way it leans. */
const gather = () => pass(`
uniform samplerCube uCube; uniform sampler2D uLight, uFacing; uniform vec3 uLo, uHi; uniform int uLayer; uniform float uGoal;
out vec4 o;
${DIR}
${FAR_AWAY}
void main() {
  bool lean = uLayer >= ${VOLUME.y};
  float y = float( lean ? uLayer - ${VOLUME.y} : uLayer ) + 0.5;
  vec3 p = mix( uLo, uHi, vec3( gl_FragCoord.x / ${VOLUME.x}.0, y / ${VOLUME.y}.0, gl_FragCoord.y / ${VOLUME.z}.0 ) );
  // A patch closer than the grid can show would leave a spot on the wall.
  vec3 cell = ( uHi - uLo ) / vec3( ${VOLUME.x}.0, ${VOLUME.y}.0, ${VOLUME.z}.0 );
  float near = 0.12 + 0.35 * dot( cell.xz, cell.xz );
  vec3 sum = vec3( 0.0 ), way = vec3( 0.0 ); float whole = 0.0, bright = 0.0;
  for ( int j = 0; j < ${S}; j ++ ) for ( int i = 0; i < ${S * 6}; i ++ ) {
    vec4 a = texelFetch( uLight, ivec2( i, j ), 0 ), b = texelFetch( uFacing, ivec2( i, j ), 0 );
    vec2 q = ( vec2( i % ${S}, j ) + 0.5 ) / ${S}.0 * 2.0 - 1.0;
    vec3 to = normalize( faceDir( i / ${S}, q ) ) * a.a - p;
    float d2 = dot( to, to ), solid = b.a * max( 0.0, - dot( to, b.xyz ) ) / sqrt( d2 + 1e-4 ) / ( d2 + 0.32 * b.a + near );
    float l = dot( a.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    sum += a.rgb * solid; whole += solid; way += normalize( to ) * l * solid; bright += l * solid;
  }
  // Points hidden from the camera know little: they give way to their neighbours.
  float known = mix( 0.05, clamp( whole * 0.16, 0.05, 1.0 ), smoothstep( - 0.7, - 0.05, far( p, textureLod( uCube, p, 2.0 ).a ) - length( p ) ) );
  vec3 mean = sum / max( whole, 1e-4 );
  float grey = dot( mean, vec3( 0.2126, 0.7152, 0.0722 ) );
  // Eyes adapt to a room, though not fully; and a lawn outside must not turn white walls green.
  vec3 all = vec3( 0.0 );
  for ( int k = 0; k < 6; k ++ ) all += min( textureLod( uCube, faceDir( k, vec2( 0.0 ) ), 4.0 ).rgb, 6.0 ) / 6.0;
  float gain = clamp( pow( uGoal / max( 0.01, 3.1416 * dot( all, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.8 ), 0.2, 4.0 );
  o = lean ? vec4( 2.0 * way / max( bright, 1e-4 ), 1.0 ) * known : vec4( mix( vec3( grey ), mean, 0.5 ) * gain, 1.0 ) * known;
}`, { uCube: null, uLight: null, uFacing: null, uLo: new Vector3(), uHi: new Vector3(), uLayer: 0, uGoal: 1 })

/** The mean light of a filled volume, in one texel. */
const average = () => pass(`
uniform highp sampler3D uVolume;
out vec4 o;
void main() {
  vec4 sum = vec4( 0.0 );
  for ( int y = 1; y < ${VOLUME.y - 1}; y ++ ) for ( int z = 1; z < ${VOLUME.z}; z += 2 ) for ( int x = 1; x < ${VOLUME.x}; x += 2 )
    sum += texelFetch( uVolume, ivec3( x, z, y ), 0 );
  o = vec4( sum.rgb / max( sum.a, 1e-4 ), 1.0 );
}`, { uVolume: null })

const encode = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

/** Owns every GPU resource of the room light, and draws into them one small step at a time. */
export class RoomProbe {
  readonly maps: RoomMaps[] = []
  private rough: WebGLCubeRenderTarget | null = null
  private views = new Map<number, WebGLRenderTarget>()
  private patches: WebGLRenderTarget | null = null
  private readonly copy = copyFace()
  private readonly list = makePatches()
  private readonly sum = gather()
  private readonly mean = average()
  private one: WebGLRenderTarget | null = null
  private readonly quad = new Mesh(new PlaneGeometry(2, 2), this.copy)
  private readonly flat = new Camera()
  private readonly eye = new PerspectiveCamera(90, 1, NEAR, FAR)
  private readonly fog = new Color()
  private readonly aim = new Vector3()

  constructor(private readonly gl: WebGLRenderer, private readonly size: number) {
    this.quad.frustumCulled = false
  }

  /** Makes the textures of a place the first time it is needed; both places then live until `dispose`. */
  open(slot: number): RoomMaps {
    let m = this.maps[slot]
    if (m) return m
    const walls = new Data3DTexture(new Uint8Array(FIELD_BYTES).fill(255), FIELD.x, FIELD.y, FIELD.z)
    walls.format = RedFormat
    walls.minFilter = walls.magFilter = LinearFilter
    walls.unpackAlignment = 1
    m = { walls, cube: null, light: null }
    if (this.size) {
      m.cube = this.cube(this.size)
      m.light = new WebGL3DRenderTarget(VOLUME.x, VOLUME.z, VOLUME.y * 2, {
        type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false,
        wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping,
      })
    }
    return (this.maps[slot] = m)
  }

  private cube(size: number): WebGLCubeRenderTarget {
    return new WebGLCubeRenderTarget(size, { type: HalfFloatType, format: RGBAFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false })
  }

  /** Draws one face of the scene around `at`. The rough look goes to a cube of its own. */
  face(scene: Scene, at: Vector3, index: number, slot: number | 'rough'): void {
    const { gl, eye, copy } = this
    const size = slot === 'rough' ? ROUGH : this.size
    let view = this.views.get(size)
    if (!view) {
      view = new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: new DepthTexture(size, size) })
      view.depthTexture!.minFilter = view.depthTexture!.magFilter = NearestFilter
      this.views.set(size, view)
    }
    // Pretending to be the screen keeps every material on the program it already has. Another output format would compile a second set.
    const encoded = !composer.active
    ;(view as { isXRRenderTarget?: boolean }).isXRRenderTarget = encoded
    view.texture.colorSpace = encoded ? SRGBColorSpace : ''

    const { fwd, up } = FACES[index]
    eye.position.copy(at)
    eye.up.copy(up)
    eye.lookAt(this.aim.copy(at).add(fwd))
    eye.updateMatrixWorld()

    const fog = scene.fog as FogExp2 | null
    const target = gl.getRenderTarget(), layer = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel()
    const exposure = gl.toneMappingExposure, clear = gl.autoClear, shadows = gl.shadowMap.autoUpdate, wanted = gl.shadowMap.needsUpdate, worlds = scene.matrixWorldAutoUpdate
    if (fog) {
      this.fog.copy(fog.color)
      if (encoded) fog.color.setRGB(encode(env.horizon.r), encode(env.horizon.g), encode(env.horizon.b))
    }
    try {
      gl.toneMappingExposure = -1
      gl.autoClear = true
      gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false
      scene.matrixWorldAutoUpdate = false
      gl.setRenderTarget(view)
      gl.render(scene, eye)

      const u = copy.uniforms
      u.uColor.value = view.texture
      u.uDepth.value = view.depthTexture
      u.uFwd.value.copy(fwd)
      u.uUp.value.copy(up)
      u.uFace.value = index
      u.uSize.value = size
      u.uEncoded.value = encoded
      const to = slot === 'rough' ? (this.rough ??= this.cube(ROUGH)) : this.maps[slot].cube!
      this.draw(copy, to, index)
    } finally {
      if (fog) fog.color.copy(this.fog)
      gl.toneMappingExposure = exposure
      gl.autoClear = clear
      gl.shadowMap.autoUpdate = shadows
      gl.shadowMap.needsUpdate = wanted
      scene.matrixWorldAutoUpdate = worlds
      gl.setRenderTarget(target, layer, mip)
    }
  }

  /** Lists the bright and dark patches of the rough look. `lo` and `hi` are measured from its centre. */
  light(lo: Vector3, hi: Vector3): void {
    this.patches ??= new WebGLRenderTarget(S * 6, S, { count: 2, type: HalfFloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false })
    const u = this.list.uniforms
    u.uCube.value = this.rough!.texture
    u.uLo.value.copy(lo)
    u.uHi.value.copy(hi)
    this.keep(() => this.draw(this.list, this.patches!))
  }

  /** Fills one layer of the light volume; there are `VOLUME.y * 2`. `goal` is the irradiance the room should settle near. */
  layer(slot: number, index: number, lo: Vector3, hi: Vector3, goal: number): void {
    const u = this.sum.uniforms
    u.uCube.value = this.rough!.texture
    u.uLight.value = this.patches!.textures[0]
    u.uFacing.value = this.patches!.textures[1]
    u.uLo.value.copy(lo)
    u.uHi.value.copy(hi)
    u.uLayer.value = index
    u.uGoal.value = goal
    this.keep(() => this.draw(this.sum, this.maps[slot].light!, index))
  }

  /** The mean light of a finished volume. It arrives a few frames later, as waiting for it would hold up the picture. */
  async average(slot: number): Promise<[number, number, number] | null> {
    this.one ??= new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false })
    this.mean.uniforms.uVolume.value = this.maps[slot].light!.texture
    this.keep(() => this.draw(this.mean, this.one!))
    const out = new Uint16Array(4)
    try { await this.gl.readRenderTargetPixelsAsync(this.one, 0, 0, 1, 1, out) } catch { return null }
    const [r, g, b] = Array.from(out, DataUtils.fromHalfFloat)
    return Number.isFinite(r + g + b) && r + g + b > 0 ? [r, g, b] : null
  }

  /** Gets the drawing programs ready without holding up the picture. */
  async prepare(): Promise<void> {
    const { gl } = this, target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })
    const ready: Promise<unknown>[] = []
    this.keep(() => {
      gl.setRenderTarget(target)
      for (const m of [this.copy, this.list, this.sum, this.mean]) {
        this.quad.material = m
        ready.push(gl.compileAsync(this.quad, this.flat))
      }
    })
    target.dispose()
    await Promise.all(ready)
  }

  private keep(run: () => void): void {
    const { gl } = this, target = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel()
    run()
    gl.setRenderTarget(target, face, mip)
  }

  private draw(material: ShaderMaterial, to: WebGLRenderTarget, layer = 0): void {
    this.quad.material = material
    this.gl.setRenderTarget(to, layer)
    this.gl.render(this.quad, this.flat)
  }

  /** Gives the textures back but stays ready for use. */
  release(): void {
    for (const m of this.maps) { m?.cube?.dispose(); m?.light?.dispose(); m?.walls.dispose() }
    this.maps.length = 0
    this.rough?.dispose()
    this.rough = null
    for (const v of this.views.values()) { v.depthTexture?.dispose(); v.dispose() }
    this.views.clear()
    this.patches?.dispose()
    this.patches = null
    this.one?.dispose()
    this.one = null
  }

  dispose(): void {
    this.release()
    for (const m of [this.copy, this.list, this.sum, this.mean]) m.dispose()
    this.quad.geometry.dispose()
  }
}
