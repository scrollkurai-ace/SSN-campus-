import { SNU_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Snu() {
  return <SsnInterior spec={{ building: SNU_BLOCK, title: 'SNU CHENNAI', subtitle: 'Academic Block 1', accent: '#0f766e' }} />
}
