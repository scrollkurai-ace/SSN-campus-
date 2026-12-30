import { MECH_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Mechanical() {
  return <SsnInterior spec={{ building: MECH_BLOCK, title: 'MECHANICAL ENGG', subtitle: 'Workshops & Mech Grounds', accent: '#a5523f' }} />
}
