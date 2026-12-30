import { MINI_AUDITORIUM } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function MiniAuditorium() {
  return <SsnInterior spec={{ building: MINI_AUDITORIUM, title: 'MINI AUDITORIUM', subtitle: 'Seminars & Club Talks', accent: '#0b3d91', kind: 'auditorium' }} />
}
