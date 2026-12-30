import { lazyPart } from '../state/lazyPart'
import { useGame } from '../state/store'
import { QUALITY } from './quality'

const useHigh = lazyPart(() => import('./PostEffectsHigh'))

/** Ambient occlusion and bloom on the high tier; nothing at all, not even a download, below it. The view is fine without them. */
export function PostEffects() {
  const tier = QUALITY[useGame((s) => s.quality)], High = useHigh(tier.ambientOcclusion || tier.bloom)
  return High && <High tier={tier} />
}
