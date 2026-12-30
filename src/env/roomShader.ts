import { ShaderChunk, ShaderLib, Vector3, type Data3DTexture, type Texture } from 'three'

/**
 * Light inside rooms, for every standard and Lambert material, kit or not. It is written into three's own lighting chunks, so
 * builders need no special material. Fragments in the open are never touched: everything hangs on `shelter`, which is 0 outside.
 *
 * Up to two captured places (see roomProbe.ts) light the rooms around them. Each has a box; a small cube map of the real scene
 * with 1 / depth in alpha (which varies evenly over a flat wall, so filtering keeps it exact), for soft reflections; a coarse volume of soft light; and a distance field of the walls for corners.
 * Only shaders that define ROOM_MIRROR, the kit's polished floors, read the cube map; the rest take their sheen from the volume.
 * `b` lies over `a`. Past its box, through a doorway say, the light of a place runs on for a little and fades. Whatever neither
 * covers but is still in an indoor zone gets even room light, tinted like the captured rooms so that the two meet unnoticed.
 */
export const ROOMS = 6

/** Shared by reference with every material: three copies plain objects by reference when it clones uniforms. */
export const room = {
  shelter: 0,
  /** Even irradiance from above and below, used until a place is captured and wherever none is. */
  up: new Vector3(1, 1, 1), down: new Vector3(1, 1, 1),
  /** Colour and level of the captured rooms against that even light. */
  tone: new Vector3(1, 1, 1),
  boxLo: Array.from({ length: ROOMS }, () => new Vector3(1e6, 1e6, 1e6)),
  boxHi: Array.from({ length: ROOMS }, () => new Vector3(-1e6, -1e6, -1e6)),
  /** Place a: its box, how far past each side its light runs on, where its cube map was taken, how far it has faded in, and 0 for `lit` when only its walls are known. */
  loA: new Vector3(), hiA: new Vector3(1, 1, 1), overLoA: new Vector3(), overHiA: new Vector3(), eyeA: new Vector3(), weightA: 0, litA: 0,
  loB: new Vector3(), hiB: new Vector3(1, 1, 1), overLoB: new Vector3(), overHiB: new Vector3(), eyeB: new Vector3(), weightB: 0, litB: 0,
  cubeA: null as Texture | null, cubeB: null as Texture | null,
  lightA: null as Texture | null, lightB: null as Texture | null,
  wallsA: null as Data3DTexture | null, wallsB: null as Data3DTexture | null,
}

/** Metres that a full texel of the distance field stands for. */
export const FIELD_REACH = 1.2
/** Horizontal and vertical probes of a light volume. The texture holds two layers of it: colour, then direction. */
export const VOLUME = { x: 24, y: 6, z: 24 } as const

const f = (n: number) => n.toFixed(4)

const PARS = /* glsl */ `
#define CAMPUS_ROOM
struct CampusRoom {
  float shelter;
  vec3 up, down, tone;
  vec3 boxLo[ ${ROOMS} ], boxHi[ ${ROOMS} ];
  vec3 loA, hiA, overLoA, overHiA, eyeA; float weightA, litA;
  vec3 loB, hiB, overLoB, overHiB, eyeB; float weightB, litB;
  highp samplerCube cubeA, cubeB;
  highp sampler3D lightA, lightB, wallsA, wallsB;
};
uniform CampusRoom campusRoom;

float roomInside( vec3 p, vec3 lo, vec3 hi ) {
  vec3 d = max( lo - p, p - hi );
  return 1.0 - smoothstep( 0.0, 0.2, max( d.x, max( d.y, d.z ) ) );
}
/** 1 at the box, 0 where its light has run out. */
float roomBeyond( vec3 p, vec3 lo, vec3 hi, vec3 overLo, vec3 overHi ) {
  vec3 d = max( ( lo - p ) / max( overLo, vec3( 0.01 ) ), ( p - hi ) / max( overHi, vec3( 0.01 ) ) );
  return 1.0 - smoothstep( 0.0, 1.0, max( d.x, max( d.y, d.z ) ) );
}
/**
 * Light on a surface that faces n, against the mean from all round; slope leans towards the light. A straight line would go
 * below zero facing away; this curve keeps the same mean and never does, as light also comes back off the other walls.
 */
float roomLean( vec3 slope, vec3 n ) {
  float size = length( slope ), r = min( 0.5 * size, 0.45 ), least = ( 1.0 - r ) / ( 1.0 + r );
  float q = 0.5 + 0.5 * dot( slope, n ) / max( size, 1e-4 );
  return least + ( 1.0 - least ) * mix( q, q * q, 2.0 * r ) / ( 0.5 - r / 3.0 );
}
/** Darkening near other surfaces. A flat wall on its own gives exactly 1. */
float roomCorner( highp sampler3D walls, vec3 lo, vec3 hi, vec3 p, vec3 n ) {
  vec3 size = hi - lo;
  float dark = 0.0;
  for ( int i = 0; i < 3; i ++ ) {
    float h = i == 0 ? 0.22 : i == 1 ? 0.55 : 1.05;
    float d = texture( walls, ( p + n * h - lo ) / size ).r * ${f(FIELD_REACH)};
    dark += clamp( ( h * 0.93 - d ) / h, 0.0, 1.0 ) * ( i == 0 ? 0.2 : i == 1 ? 0.22 : 0.2 );
  }
  return 1.0 - dark;
}
void roomProbe( highp sampler3D light, vec3 lo, vec3 hi, vec3 p, out vec3 color, out vec3 slope ) {
  vec3 q = ( p - lo ) / ( hi - lo ) * vec3( ${f(VOLUME.x)}, ${f(VOLUME.y)}, ${f(VOLUME.z)} );
  q = clamp( q, vec3( 0.5 ), vec3( ${f(VOLUME.x - 0.5)}, ${f(VOLUME.y - 0.5)}, ${f(VOLUME.z - 0.5)} ) );
  vec3 at = vec3( q.xz / vec2( ${f(VOLUME.x)}, ${f(VOLUME.z)} ), q.y / ${f(VOLUME.y * 2)} );
  vec4 c = texture( light, at ), s = texture( light, at + vec3( 0.0, 0.0, 0.5 ) );
  color = c.rgb / max( c.a, 0.001 );
  slope = s.rgb / max( s.a, 0.001 );
}
#ifdef ROOM_MIRROR
/**
 * What the cube map saw in the direction of a point on the walls of the box, so reflections stay put as you walk.
 * Where furniture hid that point the picture there is of the wrong thing in the wrong place: it melts into a haze of its colours.
 */
vec3 roomMirror( highp samplerCube cube, vec3 eye, vec3 lo, vec3 hi, vec3 p, vec3 r, float rough ) {
  vec3 wall = max( ( lo - p ) / r, ( hi - p ) / r );
  float end = max( 0.3, min( wall.x, min( wall.y, wall.z ) ) );
  vec3 w = p - eye + r * end, a = abs( w );
  float far = length( w ), seen = 1.0 / ( max( a.x, max( a.y, a.z ) ) * textureLod( cube, w, 3.0 ).a );
  float haze = 1.0 - smoothstep( 0.5, 0.9, seen );
  float lod = 1.0 + log2( 1.0 + rough * rough * 260.0 * end / max( 0.5, far ) );
  return textureLod( cube, w, mix( lod, 5.5, haze ) ).rgb;
}
#endif
`

const LIGHT = /* glsl */ `
float roomShare = 0.0;
#if defined( CAMPUS_ROOM ) && defined( RE_IndirectDiffuse )
if ( campusRoom.shelter > 0.0 ) {
  vec3 roomP = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
  vec3 roomN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  vec3 roomFlat = transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix );
  // Just in front of the surface, so the two faces of a wall fall on their own sides.
  vec3 roomQ = roomP + roomFlat * 0.06;
  float shareB = campusRoom.weightB > 0.0 ? campusRoom.weightB * roomInside( roomQ, campusRoom.loB, campusRoom.hiB ) : 0.0;
  float shareA = campusRoom.weightA > 0.0 ? campusRoom.weightA * roomInside( roomQ, campusRoom.loA, campusRoom.hiA ) * ( 1.0 - shareB ) : 0.0;
  // What runs on out of one box never covers what lies inside the other.
  float free = 1.0 - shareA - shareB;
  if ( free > 0.0 && campusRoom.weightB > 0.0 ) {
    float more = free * campusRoom.weightB * roomBeyond( roomQ, campusRoom.loB, campusRoom.hiB, campusRoom.overLoB, campusRoom.overHiB );
    shareB += more; free -= more;
  }
  if ( free > 0.0 && campusRoom.weightA > 0.0 ) shareA += free * campusRoom.weightA * roomBeyond( roomQ, campusRoom.loA, campusRoom.hiA, campusRoom.overLoA, campusRoom.overHiA );
  float indoors = shareA + shareB;
  for ( int i = 0; i < ${ROOMS}; i ++ ) indoors = max( indoors, roomInside( roomQ, campusRoom.boxLo[ i ], campusRoom.boxHi[ i ] ) );
  if ( indoors > 0.0 ) {
    float litA = shareA * campusRoom.litA, litB = shareB * campusRoom.litB, corner = 1.0;
    vec3 even = mix( campusRoom.down, campusRoom.up, 0.5 + 0.5 * roomN.y ) * campusRoom.tone;
    vec3 soft = even * ( 1.0 - litA - litB );
    vec3 seen = vec3( 0.0 );
    vec3 color, slope;
    #ifdef STANDARD
      vec3 roomV = normalize( roomP - cameraPosition ), roomR = reflect( roomV, roomN );
      float rough = material.roughness;
    #else
      vec3 roomR = roomN;
    #endif
    if ( shareA > 0.0 ) {
      corner -= shareA * ( 1.0 - roomCorner( campusRoom.wallsA, campusRoom.loA - campusRoom.overLoA, campusRoom.hiA + campusRoom.overHiA, roomP, roomFlat ) );
      if ( litA > 0.0 ) {
        roomProbe( campusRoom.lightA, campusRoom.loA, campusRoom.hiA, roomP + roomFlat * 0.35, color, slope );
        soft += litA * PI * color * roomLean( slope, roomN );
        #ifdef ROOM_MIRROR
          seen += litA * roomMirror( campusRoom.cubeA, campusRoom.eyeA, campusRoom.loA - campusRoom.overLoA * vec3( lessThan( roomP, campusRoom.loA ) ), campusRoom.hiA + campusRoom.overHiA * vec3( greaterThan( roomP, campusRoom.hiA ) ), roomP, roomR, rough );
        #else
          seen += litA * color * roomLean( slope, roomR );
        #endif
      }
    }
    if ( shareB > 0.0 ) {
      corner -= shareB * ( 1.0 - roomCorner( campusRoom.wallsB, campusRoom.loB - campusRoom.overLoB, campusRoom.hiB + campusRoom.overHiB, roomP, roomFlat ) );
      if ( litB > 0.0 ) {
        roomProbe( campusRoom.lightB, campusRoom.loB, campusRoom.hiB, roomP + roomFlat * 0.35, color, slope );
        soft += litB * PI * color * roomLean( slope, roomN );
        #ifdef ROOM_MIRROR
          seen += litB * roomMirror( campusRoom.cubeB, campusRoom.eyeB, campusRoom.loB - campusRoom.overLoB * vec3( lessThan( roomP, campusRoom.loB ) ), campusRoom.hiB + campusRoom.overHiB * vec3( greaterThan( roomP, campusRoom.hiB ) ), roomP, roomR, rough );
        #else
          seen += litB * color * roomLean( slope, roomR );
        #endif
      }
    }
    float roomOn = indoors * campusRoom.shelter;
    irradiance = mix( irradiance, soft * corner, roomOn );
    iblIrradiance *= 1.0 - roomOn;
    #if defined( RE_IndirectSpecular )
      radiance = mix( radiance, ( seen + even * RECIPROCAL_PI * 0.55 * ( 1.0 - litA - litB ) ) * ( 1.0 - 0.6 * ( 1.0 - corner ) ), roomOn );
    #endif
    roomShare = roomOn * ( litA + litB );
  }
}
#endif
`

/** Edits three's shader source once. Must run before any material is compiled. */
export function installRoomLight(): void {
  if (ShaderChunk.lights_physical_pars_fragment.includes('CAMPUS_ROOM')) return
  ShaderChunk.lights_physical_pars_fragment += PARS
  ShaderChunk.lights_lambert_pars_fragment += PARS
  ShaderChunk.lights_fragment_maps += LIGHT
  for (const id of ['standard', 'physical', 'lambert'] as const) {
    (ShaderLib[id].uniforms as Record<string, { value: unknown }>).campusRoom = { value: room }
  }
}
