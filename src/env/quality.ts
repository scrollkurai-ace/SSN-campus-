import type { Quality } from '../types'

export interface QualityTier {
  /** Square shadow map edge in texels. */
  shadowMap: number
  /** Half width of the shadowed area around the player, metres. */
  shadowReach: number
  /** Redraw the shadow map every n frames. */
  shadowInterval: number
  rainDrops: number
  stars: number
  cloudOctaves: number
  /** Edge in texels of the captured room that polished floors mirror and soft light comes from; 0 for even light and corner shading only. */
  roomMirror: number
  /** Sky-lit reflections, refreshed as the light changes. */
  skyReflections: boolean
  ambientOcclusion: boolean
  bloom: boolean
  /** Suggested upper bound for the Canvas dpr. */
  maxDpr: number
}

export const QUALITY: Record<Quality, QualityTier> = {
  low: {
    shadowMap: 1024, shadowReach: 52, shadowInterval: 3, rainDrops: 1200, stars: 700, cloudOctaves: 2,
    roomMirror: 0, skyReflections: false, ambientOcclusion: false, bloom: false, maxDpr: 1.5,
  },
  medium: {
    shadowMap: 1536, shadowReach: 72, shadowInterval: 1, rainDrops: 3500, stars: 1500, cloudOctaves: 3,
    roomMirror: 256, skyReflections: true, ambientOcclusion: false, bloom: false, maxDpr: 1.75,
  },
  high: {
    shadowMap: 2048, shadowReach: 92, shadowInterval: 1, rainDrops: 7000, stars: 2400, cloudOctaves: 4,
    roomMirror: 384, skyReflections: true, ambientOcclusion: true, bloom: true, maxDpr: 2.0,
  },
}
