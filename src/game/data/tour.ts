import type { P3 } from '../../types'
import { CLOCK_TOWER_HUB, OFFICIAL_LANDMARKS } from '../../data/ssnMapLayout'
import { PLACES, roomById } from '../../world/rooms'

export interface Stop { title: string; text: string; from: P3; to: P3; stand: P3; heading: number; guess?: boolean }
const place = (id: string) => { const p = PLACES.find((x) => x.id === id)!; return { stand: p.spawn, heading: p.heading } }
const room = (id: string) => {
  const r = roomById(id)
  return { stand: r.spawn, heading: Math.atan2(-((r.x0 + r.x1) / 2 - r.spawn[0]), -((r.z0 + r.z1) / 2 - r.spawn[2])) }
}
const at = (id: string, dx: number, y: number, dz: number): P3 => { const s = roomById(id).spawn; return [s[0] + dx, s[1] + y, s[2] + dz] }
const oat = OFFICIAL_LANDMARKS.oat.centroid
const som = OFFICIAL_LANDMARKS.som.centroid
const sace = OFFICIAL_LANDMARKS.sace.centroid
const ifound = OFFICIAL_LANDMARKS.ifound.centroid
const mech = OFFICIAL_LANDMARKS.mechanical.centroid
const lake = OFFICIAL_LANDMARKS.physicsChemLab.centroid
const cricket = OFFICIAL_LANDMARKS.cricketField.centroid
const snu = OFFICIAL_LANDMARKS.snu.centroid
const gh = OFFICIAL_LANDMARKS.gentsHostel.centroid
const lh = OFFICIAL_LANDMARKS.ladiesHostel.centroid

export const TOUR: readonly Stop[] = [
  {
    title: 'OMR Main Gate Boulevard',
    text: 'Enter from Old Mahabalipuram Road on the east edge—royal palms, blooming gulmohar, and flower beds line the drive west.',
    from: [462, 8.5, -4.4], to: [396, 2.5, -4.4], ...place('main-gate'),
  },
  {
    title: 'SACE & iFound Incubation',
    text: 'North-west of the gate stand Career Education and SSN Incubation Foundation, where ideas launch.',
    from: [412, 12, -26], to: [(sace[0] + ifound[0]) / 2, 5, (sace[1] + ifound[1]) / 2], ...place('ifound'),
  },
  {
    title: 'Main Auditorium SSN',
    text: 'Keynotes, cultural finals, and graduation farewells sit right beside the Alumni Memories Tree and Staff Quarters.',
    from: at('main-auditorium', 2.2, 3.0, 4.5), to: at('main-auditorium', -2.0, 2.0, -7.0), ...room('main-auditorium'),
  },
  {
    title: 'SSN Alumni Memories Tree',
    text: 'Right outside Main Auditorium’s east door—gather beneath the glowing banyan canopy to read and pin live memories from every batch.',
    from: [274.5, 6.2, -72.0], to: [285, 4.5, -82.1], ...place('alumni-tree'),
  },
  {
    title: 'School Of Management SSN',
    text: 'Management campus framed between the north-east lawns, Clock Tower Park, and Main Auditorium.',
    from: [148, 13, -44], to: [som[0], 6, som[1]], ...place('som'),
  },
  {
    title: 'Alumni Avenue Plaques',
    text: 'Tree-lined promenade linking the east gate to the heart of campus—32 batch plaques from 1996 to 2027.',
    from: [176, 5, -36], to: [46, 2.5, -36], ...place('alumni-avenue'),
  },
  {
    title: 'Clock Tower Park',
    text: 'Grand stepped amphitheatre and 26 m concrete monolith at the circular north-east lawn—calm reflecting basin below, Ashwins Store just west.',
    from: [58, 12.5, -42], to: [CLOCK_TOWER_HUB.center[0], 10.5, CLOCK_TOWER_HUB.center[1]], ...place('clock-tower'),
  },
  {
    title: 'Circular Fountain & Bougainvillea Garden',
    text: 'Right at the heart of campus: 360° umbrella fountain beneath billowing bougainvillea arches connecting Admin, CDC, Clock Tower, and Central Library.',
    from: [10, 11.5, 20], to: [0, 2.4, 0], ...place('fountain'),
  },
  {
    title: 'Central Library',
    text: 'Bright two-storey library positioned right between CDC and ECE, linked directly to the Fountain Garden south walkway.',
    from: [20.5, 5.8, 43.0], to: [30.5, 5.2, 34.5], ...place('library'),
  },
  {
    title: 'CSE & IT Department Blocks',
    text: 'East of Central Library—IT stands immediately beside CSE, right by the 619.8 m Campus Dash start.',
    from: [76, 8, 42], to: [75, 4.5, 8], ...place('cse'),
  },
  {
    title: 'Open Air Theater (Instincts)',
    text: 'South-east of CSE, north-west of Gents Hostel—lights, music, and Invente booths filling the lawn.',
    from: [oat[0] + 22, 9, oat[1] + 26], to: [oat[0], 3.5, oat[1] - 6], ...place('oat'),
  },
  {
    title: 'Gents Hostels (GH & GH 5)',
    text: 'South-east courtyards where corridor jokes, laundry runs, and late-night exam plans never stopped.',
    from: [164, 12, 48], to: [gh[0], 6, gh[1]], ...place('gents-hostel'),
  },
  {
    title: 'South Academic Belt (Civil & EEE)',
    text: 'ECE and the shared Civil & EEE building anchor the southern green spine leading toward Chemical and Biomedical.',
    from: [46, 15, 118], to: [35, 6, 152], ...place('civil'),
  },
  {
    title: 'Chemical Engineering Department',
    text: 'Chemical Engineering: Process flows, distillation columns, lab coats, and the tightest-knit batch on campus.',
    from: [96, 11.5, 108], to: [108.5, 6.0, 144], ...place('chemical'),
  },
  {
    title: 'Biomedical Engineering Department',
    text: 'Biomedical Engineering: Where engineering meets healthcare—late-evening lab projects and quiet brilliance.',
    from: [206, 10.5, 144], to: [170, 5.5, 158], ...place('biomedical'),
  },
  {
    title: 'Ladies Hostel (North-West)',
    text: 'Shaded courtyards north-west of the Fountain Garden, framing the path to the Sports Complex.',
    from: [-12, 11, -84], to: [lh[0], 6, lh[1]], ...place('ladies-hostel'),
  },
  {
    title: 'Mechanical, M.E & Mech Grounds',
    text: 'West of the Fountain Garden: evening tennis-ball cricket kicks off during golden hour with sixer cheers!',
    from: [-120, 8, 22], to: [mech[0] - 42, 3, -7], ...place('mech-grounds'),
  },
  {
    title: 'Main Canteen & Sports Complex',
    text: 'Post-match dosai, egg puffs, and filter coffee right beside the Sports Complex, indoor courts, and athletics track.',
    from: [-176, 11.5, -56], to: [-207, 4.5, -44], ...place('main-canteen'),
  },
  {
    title: 'Mini Aud, Phys/Chem & SW Lake',
    text: 'Fresher’s Block steps down to Mini Auditorium, Physics & Chemistry Lab, and Kalavakkam Lake.',
    from: [-128, 12, 116], to: [lake[0] - 24, 2, lake[1] + 22], ...place('physics-chem-lab'),
  },
  {
    title: 'SNU Chennai & SSN Cricket Field',
    text: 'On the far west stand Shiv Nadar University and the lush green oval flanked by jump ramps.',
    from: [snu[0] - 30, 14, snu[1] - 46], to: [cricket[0], 2, cricket[1]], ...place('cricket-field'),
  },
]

export const START_VIEW = { from: [452, 9.5, -4.4] as P3, to: [0, 8.5, -4.4] as P3 }
export const START_TALL = { from: [456, 11, -4.4] as P3, to: [120, 4.5, -4.4] as P3 }
