import { INDOOR_STADIUM } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function IndoorStadium() {
  return <SsnInterior spec={{ building: INDOOR_STADIUM, title: 'INDOOR STADIUM', subtitle: 'Badminton · Courts · Fitness', accent: '#0b3d91', kind: 'stadium' }} />
}
