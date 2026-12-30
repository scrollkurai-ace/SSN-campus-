import { IFOUND } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function IFound() {
  return <SsnInterior spec={{ building: IFOUND, title: 'SSN iFOUND', subtitle: 'Startups · Prototypes · Mentors', accent: '#0c355c', kind: 'ifound' }} />
}
