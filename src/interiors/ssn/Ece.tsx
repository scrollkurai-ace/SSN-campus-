import { ECE_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Ece() {
  return <SsnInterior spec={{ building: ECE_BLOCK, title: 'ECE DEPARTMENT', subtitle: 'Electronics & Communication', accent: '#0b3d91' }} />
}
