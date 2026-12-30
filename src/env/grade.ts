import { ShaderChunk } from 'three'

/**
 * The film look, laid over AgX: plain AgX is deliberately flat and leaves midday looking grey.
 * It is written into three's own AgX function, so direct rendering and the effect chain both use it,
 * and `agxToneMap` in atmosphere.ts repeats the same sums for fog.
 */
export const GRADE = {
  /** White balance before tone mapping: open shade under this sky is otherwise very blue. */
  balance: [1.05, 1, 0.91] as const,
  /** Contrast, applied after the curve. */
  power: 1.17,
  saturation: 1.17,
}

const f = (n: number) => n.toFixed(4)
const EXPOSE = 'color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;'
const LOOK = 'color = AgXOutsetMatrix * color;'

/** Edits three's shader source once. Must run before any material is compiled. */
export function installGrade(): void {
  const source = ShaderChunk.tonemapping_pars_fragment
  if (source.includes('campusGrade')) return
  const parts = source.split('vec3 AgXToneMapping(')
  if (parts.length !== 2 || !parts[1].includes(EXPOSE) || !parts[1].includes(LOOK)) throw new Error('three.js changed its AgX shader: update src/env/grade.ts')
  const [r, g, b] = GRADE.balance
  ShaderChunk.tonemapping_pars_fragment = `${parts[0]}vec3 AgXToneMapping(${parts[1]
    .replace(EXPOSE, `if ( toneMappingExposure < 0.0 ) return max( - color, vec3( 0.0 ) ); /* exposure -1: plain scene light for roomProbe.ts, without a second shader */
	color *= vec3( ${f(r)}, ${f(g)}, ${f(b)} ); /* campusGrade */\n\t${EXPOSE}`)
    .replace(LOOK, `color = pow( max( color, vec3( 0.0 ) ), vec3( ${f(GRADE.power)} ) );
	color = mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, ${f(GRADE.saturation)} );\n\t${LOOK}`)}`
}
