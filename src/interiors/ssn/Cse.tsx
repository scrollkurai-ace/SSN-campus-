import { CSE_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Cse() {
  return <SsnInterior spec={{ building: CSE_BLOCK, title: 'CSE DEPARTMENT', subtitle: 'Computer Science & Engineering', accent: '#0b3d91' }} />
}
