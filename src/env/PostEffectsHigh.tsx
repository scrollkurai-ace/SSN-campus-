import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useLayoutEffect, useRef } from 'react'
import { composer, env } from './envState'
import type { QualityTier } from './quality'

const AO_STRENGTH = 1.5
/** The one setting changed live; n8ao ships no types. */
interface AoPass { configuration: { intensity: number }; depthMipAtlas?: { dispose: () => void } }

/** Loaded only on tiers that use it: contact shading, then a faint bloom on lamps and the sun. */
export default function PostEffectsHigh({ tier }: { tier: QualityTier }) {
  const ao = useRef<AoPass>(null)
  useLayoutEffect(() => {
    composer.active = true
    return () => {
      composer.active = false
      // n8ao does not free this texture when it is disposed, so every change of quality would leak one.
      ao.current?.depthMipAtlas?.dispose()
    }
  }, [])
  useFrame(() => {
    // The pass knows nothing about fog and would draw dark creases through it.
    if (ao.current) ao.current.configuration.intensity = AO_STRENGTH * (1 - 0.85 * env.fog) * (1 - 0.3 * env.rain)
  })
  return (
    <EffectComposer multisampling={4}>
      {tier.ambientOcclusion ? <N8AO ref={ao} halfRes aoRadius={1.6} distanceFalloff={0.8} intensity={AO_STRENGTH} quality="medium" /> : <></>}
      {tier.bloom ? <Bloom mipmapBlur intensity={0.32} luminanceThreshold={1.15} luminanceSmoothing={0.3} /> : <></>}
      <ToneMapping mode={ToneMappingMode.AGX} />
    </EffectComposer>
  )
}
