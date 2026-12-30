import { CIVIL_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Civil() {
  return <SsnInterior spec={{ building: CIVIL_BLOCK, title: 'CIVIL & EEE DEPARTMENT', subtitle: 'Civil · Electrical & SSN Research Centre', accent: '#1d4d82' }} />
}
