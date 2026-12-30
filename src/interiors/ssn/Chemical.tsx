import { CHEM_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Chemical() {
  return <SsnInterior spec={{ building: CHEM_BLOCK, title: 'CHEMICAL ENGG', subtitle: 'Process Engineering & Labs', accent: '#1f5a75' }} />
}
