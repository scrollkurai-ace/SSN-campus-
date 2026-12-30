import { SOM_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Som() {
  return <SsnInterior spec={{ building: SOM_BLOCK, title: 'SCHOOL OF MANAGEMENT', subtitle: 'SoM · SSN', accent: '#1d4d82' }} />
}
