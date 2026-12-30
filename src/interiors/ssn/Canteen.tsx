import { MAIN_CANTEEN } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Canteen() {
  return <SsnInterior spec={{ building: MAIN_CANTEEN, title: 'MAIN CANTEEN', subtitle: 'Dosa · Egg Puff · Filter Coffee', accent: '#a5523f', kind: 'canteen' }} />
}
