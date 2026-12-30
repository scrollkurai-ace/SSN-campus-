import { ME_DEPT_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function MeDept() {
  return <SsnInterior spec={{ building: ME_DEPT_BLOCK, title: 'M.E DEPARTMENT', subtitle: 'Postgraduate Engineering', accent: '#8d4c3e' }} />
}
