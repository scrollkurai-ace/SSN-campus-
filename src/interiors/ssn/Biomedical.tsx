import { BIOMED_BLOCK } from '../../world/buildings'
import { SsnInterior } from './SsnInterior'

export default function Biomedical() {
  return <SsnInterior spec={{ building: BIOMED_BLOCK, title: 'BIOMEDICAL ENGG', subtitle: 'Medical Systems & Bio Labs', accent: '#256b6e' }} />
}
