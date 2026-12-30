import type { P3 } from '../../types'
import {
  ALUMNI_AVENUE_ANCHOR,
  OFFICIAL_LANDMARKS,
  TRACK_OVAL_ANCHOR,
} from '../../data/ssnMapLayout'
import { roomById } from '../../world/rooms'
import { groundY } from './places'

export type Clip = 'idle' | 'talk' | 'phone' | 'wave' | 'walk' | 'run' | 'sit' | 'eat' | 'read' | 'type' | 'ground' | 'shoot' | 'cheer' | 'serve' | 'leap' | 'shake'
export interface Look {
  skin: number; hair: number; top: string; bottom: string; accent?: string
  long?: boolean; kurta?: boolean; pack?: boolean; card?: boolean; apron?: boolean; cap?: boolean; glasses?: boolean; dupatta?: boolean; tall?: number
}
export const SKINS = ['#8a5a3c', '#a9744f', '#c08a63', '#6f452e', '#b67c55', '#9b6644'] as const
export const HAIRS = ['#1d1613', '#2a1c15', '#120f0e', '#3b2a20', '#8d8780'] as const

export type NpcId =
  | 'filter' | 'kesari' | 'sambar' | 'avial' | 'idiyappam' | 'appam' | 'puttu' | 'payasam' | 'pazham' | 'rasam' | 'murukku'
  | 'bajji' | 'bonda' | 'vada' | 'laddu' | 'sundal' | 'adhirasam' | 'pongal' | 'mysorepak' | 'paniyaram' | 'kozhukattai' | 'halwa'
export interface Npc { id: NpcId; name: string; role: string; p: P3; heading: number; clip: Clip; look: Look; radius?: number }

const N = 0, E = -Math.PI / 2, S = Math.PI, W = Math.PI / 2
const out = (x: number, z: number): P3 => [x, groundY(x, z), z]
const inside = (room: string, dx = 0, dz = 0): P3 => {
  const s = roomById(room).spawn
  return [s[0] + dx, s[1], s[2] + dz]
}
const b0 = TRACK_OVAL_ANCHOR.basketballCourts[0].bbox
const ash = OFFICIAL_LANDMARKS.ashwins.bbox

export const NPCS: readonly Npc[] = [
  { id: 'filter', name: 'Filter Kaapi', role: 'Alumni guide, Class of 2016', p: out(432, -10.5), heading: E, clip: 'wave', radius: 3.0, look: { skin: 1, hair: 0, top: '#0b3d91', bottom: '#2b3550', long: true, card: true } },
  { id: 'kesari', name: 'Kesari', role: 'CSE Department desk', p: inside('cse-lobby', -0.8, 0), heading: S, clip: 'idle', radius: 3.0, look: { skin: 2, hair: 1, top: '#f4f1ea', bottom: '#3a3d45', long: true, card: true, accent: '#0b3d91', dupatta: true, kurta: true } },
  { id: 'sambar', name: 'Egg Puff', role: 'Main Canteen counter', p: inside('main-canteen', -1.2, -1.0), heading: S, clip: 'serve', radius: 3.4, look: { skin: 3, hair: 2, top: '#f4f1ea', bottom: '#34363c', apron: true, cap: true, accent: '#2b7a5e' } },
  { id: 'avial', name: 'Samosa', role: 'Tiffin & snacks counter', p: inside('main-canteen', 1.2, -1.0), heading: S, clip: 'serve', radius: 3.4, look: { skin: 0, hair: 4, top: '#f4f1ea', bottom: '#34363c', apron: true, cap: true, accent: '#d99b26' } },
  { id: 'idiyappam', name: 'Gulab Jamun', role: 'Kaveri house captain', p: out(-17.2, 29), heading: S, clip: 'talk', look: { skin: 3, hair: 2, top: '#0b3d91', bottom: '#1f2226', tall: 1.03 } },
  { id: 'appam', name: 'Rasmalai', role: 'Vaigai house captain', p: out(-15.5, 28.6), heading: S, clip: 'idle', look: { skin: 1, hair: 0, top: '#c97b1e', bottom: '#2b3550', long: true } },
  { id: 'puttu', name: 'Kaju Katli', role: 'Palar house captain', p: out(-13.8, 28.6), heading: S, clip: 'talk', look: { skin: 5, hair: 1, top: '#2b7a5e', bottom: '#1f2226', glasses: true } },
  { id: 'payasam', name: 'Soan Papdi', role: 'Bhavani house captain', p: out(-12.1, 29), heading: S, clip: 'idle', look: { skin: 4, hair: 0, top: '#9c3a5a', bottom: '#34363c', long: true, tall: 0.98 } },
  { id: 'pazham', name: 'Jigarthanda', role: 'Alumni Avenue caretaker', p: out(ALUMNI_AVENUE_ANCHOR.centroid[0], -35), heading: S, clip: 'idle', look: { skin: 3, hair: 4, top: '#6d8a5a', bottom: '#5b4a3a', cap: true, accent: '#e9d9a8' } },
  { id: 'rasam', name: 'Badam Milk', role: 'Central Library desk', p: inside('library', -0.9, -0.8), heading: E, clip: 'idle', radius: 2.8, look: { skin: 2, hair: 4, top: '#0b3d91', bottom: '#f4f1ea', kurta: true, dupatta: true, accent: '#d99b26', glasses: true, long: true } },
  { id: 'murukku', name: 'Murukku', role: 'CSE Lab mentor', p: inside('cse-lab', 0, -0.8), heading: S, clip: 'talk', radius: 3.0, look: { skin: 1, hair: 4, top: '#dfe5ea', bottom: '#4a4038', glasses: true, card: true, tall: 1.04 } },
  { id: 'bajji', name: 'Bajji', role: 'Ashwins Store counter', p: out(ash.x1 + 2.6, -61), heading: E, clip: 'serve', radius: 3.0, look: { skin: 0, hair: 2, top: '#d99b26', bottom: '#34363c', apron: true, accent: '#0b3d91' } },
  { id: 'bonda', name: 'Bonda', role: 'Hostel laundry desk', p: inside('boys-lobby', 0, 0), heading: E, clip: 'idle', radius: 3.0, look: { skin: 5, hair: 0, top: '#4f86a8', bottom: '#2b3550', tall: 1.02 } },
  { id: 'vada', name: 'Vada', role: 'Basketball Court 1 regular', p: out((b0.x0 + b0.x1) / 2, b0.z1 + 3.4), heading: N, clip: 'cheer', look: { skin: 0, hair: 2, top: '#d99b26', bottom: '#1f2226', tall: 1.06 } },
  { id: 'laddu', name: 'Laddu', role: 'Ring toss host, Clock Tower Park', p: out(15.4, 28.8), heading: S, clip: 'wave', look: { skin: 4, hair: 1, top: '#0b3d91', bottom: '#d99b26', kurta: true, dupatta: true, accent: '#f4f1ea', long: true } },
  { id: 'sundal', name: 'Pani Puri', role: 'Sports Complex rally champ', p: inside('stadium-courts', 0.8, 0.8), heading: W, clip: 'idle', look: { skin: 2, hair: 0, top: '#1a5cc8', bottom: '#34363c', glasses: true } },
  { id: 'adhirasam', name: 'Athirasam', role: 'Class of 2012, back for sunset', p: out(4.8, 29), heading: N, clip: 'talk', look: { skin: 5, hair: 2, top: '#1a5cc8', bottom: '#2b3550', long: true, pack: true } },
  { id: 'pongal', name: 'Maggi', role: 'Always waiting for hot snacks', p: out(6.8, 30.5), heading: N, clip: 'ground', look: { skin: 1, hair: 1, top: '#d8a836', bottom: '#4a5a6a' } },
  { id: 'mysorepak', name: 'Mysore Pak', role: 'Filter-coffee & cricket fanatic', p: out(4.8, 35.2), heading: E, clip: 'phone', look: { skin: 2, hair: 0, top: '#f4f1ea', bottom: '#0b3d91', kurta: true, long: true, dupatta: true, accent: '#d99b26' } },
  { id: 'paniyaram', name: 'Jalebi', role: 'Campus trivia quiz host', p: inside('it-lobby', -0.4, 0), heading: E, clip: 'talk', radius: 2.4, look: { skin: 3, hair: 0, top: '#8c3b8f', bottom: '#1f2226', glasses: true, card: true } },
  { id: 'kozhukattai', name: 'Masala Chai', role: 'Crest tile restorer', p: out(76, 30.5), heading: N, clip: 'phone', look: { skin: 4, hair: 3, top: '#f4f1ea', bottom: '#0b3d91', long: true, pack: true } },
  { id: 'halwa', name: 'Halwa', role: 'Walking the 100 km alumni loop', p: out(138, -35), heading: W, clip: 'idle', look: { skin: 0, hair: 2, top: '#0b3d91', bottom: '#072863', pack: true, cap: true, accent: '#d99b26' } },
]
export const npcById = (id: string): Npc => NPCS.find((n) => n.id === id)!

export const CROWD_NAMES = [
  'Jangiri', 'Palkova', 'Badusha', 'Kheer', 'Payasam', 'Lassi', 'Rose Milk', 'Nannari',
  'Kaju Roll', 'Barfi', 'Rava Laddu', 'Boondi', 'Appam', 'Idiyappam', 'Puttu', 'Sundal',
  'Pakoda', 'Cutlet', 'Mixture', 'Thenkuzhal', 'Seedai', 'Kara Sev', 'Boli', 'Paniyaram',
  'Uttapam', 'Dosa', 'Idli', 'Pongal', 'Pesarattu', 'Upma', 'Kichadi', 'Sevai',
] as const

export const CHATTER: Record<'walk' | 'eat' | 'study' | 'class' | 'sport' | 'chill' | 'chai' | 'run' | 'fest', readonly string[]> = {
  walk: [
    'Machan, 8 AM rush from the OMR Gate already?',
    'Alumni Avenue shade makes every late walk feel shorter.',
    'If anyone asks, I was inside the circular Central Library.',
    'Every road pulls you straight back to the Clock Tower monolith.',
    'Walked past SNU Chennai & the Cricket Field—that west breeze!',
    'Golden hour behind Mini Aud overlooking the SW lake is unbeatable.',
  ],
  eat: [
    'Filter coffee first, deadlines later. Scientific fact.',
    'Hot veg puffs off the tray at Main Canteen—zero regrets.',
    'Ashwins Store right north of Clock Tower always saves the 4 PM break!',
    'Curd rice with pickle defeats Chennai afternoons every time.',
  ],
  study: [
    'Circular library acoustics keep everyone surprisingly quiet.',
    'Exam tomorrow, notes printed ten minutes ago. Classic.',
    'Corner desk upstairs overlooking the trees—do not take it.',
  ],
  class: [
    'Roll call already? Just walked in past SACE and iFound!',
    'Record correction today at Phys & Chem Lab—please let the graph match.',
    'Back bench in Fresher’s Block once, back bench forever.',
  ],
  sport: [
    'One more over at Mech Grounds before sunset!',
    'Sixer over the neem canopy counts double!',
    'Floodlights on at SSN Cricket Field—nobody leaves early.',
    'Loser at Sports Complex buys chilled rose milk at Ashwins.',
  ],
  chill: [
    'Clock Tower night breeze + acoustic guitar on the stepped plaza!',
    'We promised a batch reunion right here every single year.',
    'Sunset reflections on Kalavakkam Lake behind Phys & Chem Lab.',
    'Four years felt forever in exams and five minutes looking back.',
  ],
  fest: [
    'Instincts sound check is booming out of the Open Air Theater!',
    'Invente robotics booths are packed right between CSE and Gents Hostel.',
    'Three nights of lights, music, and lost voices.',
  ],
  chai: [
    'Filter coffee and puff at Ashwins Store resets the entire afternoon.',
    'Quick sprint from SoM or Library straight to Ashwins!',
    'Samosa count before sunset: classified.',
  ],
  run: [
    '619.8 m around the real Campus Dash loop—push for gold!',
    'Watch the Mech Grounds ramp if someone goes airborne!',
  ],
}
