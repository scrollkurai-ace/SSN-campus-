import { lazyPart } from '../../state/lazyPart'
import { useSave } from '../save'
import { toast } from '../session'

const useGround = lazyPart(() => import('./FestGround'))
const failed = () => toast({ kind: 'note', title: 'Instincts Fest did not load', text: 'Reload the page and it will be up. Your progress is safe.', reload: true })

/** Instincts main stage, Invente booths, bunting, and bulbs — loaded on demand from Explore or Options. */
export function Fest() {
  const FestGround = useGround(useSave((s) => s.fest), failed)
  return FestGround && <FestGround />
}
