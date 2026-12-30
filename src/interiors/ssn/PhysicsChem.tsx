import { PHYSICS_CHEM_LAB } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function PhysicsChem() {
  return <SsnInterior spec={{ building: PHYSICS_CHEM_LAB, title: 'PHYSICS & CHEM LAB', subtitle: 'Lakefront Science Block', accent: '#266678' }} />
}
