import { GIRLS_HOSTEL } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function GirlsHostel() {
  return <SsnInterior spec={{ building: GIRLS_HOSTEL, title: "GIRLS' HOSTEL (LH2)", subtitle: 'Ladies Hostel Courtyard', accent: '#a24c58', kind: 'hostel' }} />
}
