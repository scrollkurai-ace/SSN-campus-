import { ASHWINS_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Ashwins() {
  return <SsnInterior spec={{ building: ASHWINS_BLOCK, title: 'ASHWINS STORE', subtitle: 'Puffs · Snacks · Cool Drinks', accent: '#c2410c', kind: 'canteen' }} />
}
