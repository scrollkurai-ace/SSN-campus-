import type { P3 } from '../../types'
import { roomById } from '../../world/rooms'

/** Three SSN alumni pillars hidden where each one lives on the real Kalavakkam campus. */
export type TokenId = 'knowledge' | 'innovation' | 'fellowship'
export interface Token { id: TokenId; name: string; sub: string; meaning: string; color: string; p: P3; clue: string }

const lib = roomById('library').spawn
const ifound = roomById('ifound-lobby').spawn
export const TOKENS: readonly Token[] = [
  {
    id: 'knowledge', name: 'Knowledge', sub: 'Central Library', meaning: 'Circular stacks and quiet exam-week breakthroughs',
    color: '#0b3d91', p: [lib[0] - 1.5, lib[1], lib[2] + 1.0], clue: 'Inside the circular Central Library north of Alumni Avenue',
  },
  {
    id: 'innovation', name: 'Innovation', sub: 'iFound', meaning: 'Prototypes turned into working ideas',
    color: '#d99b26', p: [ifound[0] - 1.2, ifound[1], ifound[2] - 0.8], clue: 'Inside SSN Incubation Foundation, south-west of the academic core',
  },
  {
    id: 'fellowship', name: 'Fellowship', sub: 'Clock Tower Park', meaning: 'Friends gathered under the glowing dials',
    color: '#2b7a5e', p: [6.5, 0.14, 24], clue: 'On the sunny south-east lawn of Clock Tower Park',
  },
]
