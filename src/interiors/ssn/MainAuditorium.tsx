import { MAIN_AUDITORIUM } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function MainAuditorium() {
  return <SsnInterior spec={{ building: MAIN_AUDITORIUM, title: 'MAIN AUDITORIUM', subtitle: 'Convocations · Instincts · Farewell', accent: '#7a1b2b', kind: 'auditorium' }} />
}
