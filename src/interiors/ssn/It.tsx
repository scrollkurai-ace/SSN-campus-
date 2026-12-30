import { IT_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function It() {
  return <SsnInterior spec={{ building: IT_BLOCK, title: 'IT DEPARTMENT', subtitle: 'Information Technology', accent: '#154b8a' }} />
}
