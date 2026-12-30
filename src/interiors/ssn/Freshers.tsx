import { FRESHERS_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Freshers() {
  return <SsnInterior spec={{ building: FRESHERS_BLOCK, title: "FRESHER'S BLOCK", subtitle: 'First-Year Halls & Studios', accent: '#365880' }} />
}
