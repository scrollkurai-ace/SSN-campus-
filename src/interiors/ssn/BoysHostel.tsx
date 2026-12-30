import { BOYS_HOSTEL } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function BoysHostel() {
  return <SsnInterior spec={{ building: BOYS_HOSTEL, title: "BOYS' HOSTEL (GH2)", subtitle: 'Gents Hostel Sector', accent: '#b5543e', kind: 'hostel' }} />
}
