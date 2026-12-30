import { SACE_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Sace() {
  return <SsnInterior spec={{ building: SACE_BLOCK, title: 'SACE', subtitle: 'School Of Advanced Career Education', accent: '#1b4f8c' }} />
}
