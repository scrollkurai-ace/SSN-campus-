import { CENTRAL_LIBRARY } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Library() {
  return <SsnInterior spec={{ building: CENTRAL_LIBRARY, title: 'CENTRAL LIBRARY', subtitle: 'Circular Atrium · Quiet Stacks', accent: '#0b3d91', kind: 'library' }} />
}
