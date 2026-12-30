import { useGame } from '../state/store'
import type { P3, Weather } from '../types'
import { TRACK_OVAL_ANCHOR } from '../data/ssnMapLayout'
import { COLLECTIBLES } from './data/collectibles'
import type { NpcId } from './data/npcs'
import { TRAVEL, type Travel } from './data/places'
import { award, gainXp, skipTo, talkTo, travel } from './director'
import { startLap } from './gigs/run'
import { useSave } from './save'
import { show, useSession } from './session'

export interface Outing {
  id: string; name: string; line: string; say: string
  to: string | { p: P3; heading: number }
  hour?: number; dark?: boolean; weather?: Weather; talk?: NpcId; bike?: string; lap?: boolean; fest?: boolean
}
const N = 0, W = Math.PI / 2
const b0 = TRACK_OVAL_ANCHOR.basketballCourts[0].bbox
/** 19 official SSN + SNU Chennai outings synced to `src/data/ssnMapLayout.ts`. */
export const OUTINGS: readonly Outing[] = [
  { id: 'fountain', name: 'Circular Fountain & Bougainvillea Garden', line: 'Umbrella fountain & purple floral pergola', say: 'Right at the heart of campus—north to Clock Tower, south to Central Library & ECE, east to CDC, west to Admin.', to: 'fountain', hour: 10 },
  { id: 'clock-tower', name: 'Clock Tower Park', line: 'Monolith plaza east of Ashwins Store', say: 'Grand stepped amphitheatre at the north-east circular lawn. Jump to 9 PM for fireflies and guitar vibes.', to: 'clock-tower', hour: 17.5 },
  { id: 'ashwins', name: 'Ashwins Store', line: 'Hot filter coffee west of Clock Tower', say: 'Just west of the Clock Tower circular park—grab a quick coffee or puff.', to: 'ashwins', hour: 16.5 },
  { id: 'canteen', name: 'Main Canteen', line: 'Idli-sambar, veg puffs, filter coffee', say: 'Sambar and Avial are serving right behind the counter.', to: 'room:main-canteen', hour: 13 },
  { id: 'library', name: 'Central Library Exam Grind', line: 'Between CDC and ECE — last-night notes', say: 'Two bright floors right between CDC and ECE—reading hall below, quiet gallery above.', to: 'room:library', hour: 15 },
  { id: 'alumni', name: 'Alumni Avenue Plaques', line: 'Batch stories & live guestbook (1996–2027)', say: 'Click or press E at any of the 32 batch plaques to sign the guestbook.', to: 'alumni-avenue', hour: 10 },
  { id: 'alumni-tree', name: 'Alumni Memories Tree', line: 'Banyan canopy, glowing ribbons & live guestbook', say: 'Right east of Main Auditorium—press E to read & pin a live memory!', to: 'alumni-tree', hour: 18.5 },
  { id: 'chemical', name: 'Chemical Engineering', line: 'ChemE Block: mass transfer, heat transfer & 8 AM labs', say: 'ChemE Block: survived mass transfer, heat transfer, and 8 AM labs together.', to: 'chemical', hour: 10.5 },
  { id: 'biomedical', name: 'Biomedical Engineering', line: 'BME Block: circuits, sensors & lab bench friendships', say: 'BME Block: circuits, sensors, and friendships built across every lab bench.', to: 'biomedical', hour: 16.5 },
  { id: 'instincts', name: 'Open Air Theater (Instincts)', line: 'SE lawn stage, lights & night crowd', say: 'Floodlights blazing between CSE and Gents Hostel!', to: { p: [122, 0.1, 70], heading: N }, hour: 21, dark: true, fest: true },
  { id: 'invente', name: 'Invente Tech Booths', line: 'Six department booths around the OAT', say: 'Robotics, AI, circuits, and demos ringing the lawn.', to: { p: [122, 0.1, 68], heading: W }, hour: 11, fest: true },
  { id: 'mech-cricket', name: 'Mech Grounds Evening Cricket', line: 'Tennis-ball sixers at golden hour', say: 'Walk to the pitch and press E to smash a sixer!', to: { p: [-139, 0.1, 16], heading: N }, hour: 17.5 },
  { id: 'cricket', name: 'SSN Cricket Field', line: 'Far-west oval & flanking jump ramps', say: 'Two scooter ramps sit right on the west and east wings.', to: 'cricket-field', hour: 16.5 },
  { id: 'hostel', name: 'Hostel Terrace Night Talks', line: 'Late breeze by Gents & Ladies Hostels', say: 'Corridor jokes, laundry runs, and lifelong friends.', to: 'gents-hostel', hour: 21, dark: true },
  { id: 'ifound', name: 'Incubation Foundation & SACE', line: 'East innovation hub near OMR Gate', say: 'Step inside iFound to hunt the Innovation token.', to: 'room:ifound-lobby', hour: 14 },
  { id: 'basketball', name: 'Sports Complex Basketball', line: 'Eight north-facing shots vs Vada', say: 'Loser buys chilled rose milk at Ashwins Store.', to: { p: [(b0.x0 + b0.x1) / 2, 0.1, b0.z1 + 3.4], heading: N }, hour: 17.3, talk: 'vada' },
  { id: 'corridor', name: 'IT & CSE Corridor', line: 'IT right beside CSE & SSN Trivia Quiz', say: 'IT Department stands immediately west of CSE—find Paniyaram inside for the quiz.', to: 'room:it-lobby', hour: 9.5 },
  { id: 'snu', name: 'SNU Chennai & SW Lakefront', line: 'West studios overlooking the lake', say: 'Stroll past SNU, Mini Aud, and Phys & Chem Lab to the water.', to: 'snu', hour: 16.5 },
  { id: 'auditorium', name: 'Main Auditorium', line: 'Empty seats, quiet farewell echo', say: 'Step up front—every graduation farewell passed through here.', to: 'room:main-auditorium', hour: 18 },
]
export const outingById = (id: string) => OUTINGS.find((o) => o.id === id)

const REACH = 45
function hunt(): { at: Travel; say: string } {
  const got = useGame.getState().collected, outside = TRAVEL.filter((t) => t.building === null)
  for (const c of COLLECTIBLES) {
    if (c.kind === 'tile' || got.includes(c.id)) continue
    const at = outside.find((t) => Math.hypot(t.p[0] - c.p[0], t.p[2] - c.p[2]) < REACH)
    if (at) return { at, say: `A treat is nearby: ${c.where.toLowerCase()}.` }
  }
  return { at: outside[0], say: 'Every puff and coffee is collected!' }
}

const isNight = (h: number) => h >= 18.8 || h < 4.5
function arrive(at: { p: P3; heading: number }, name: string, say: string, hour = useGame.getState().hour) {
  useSession.setState({ talk: null, mini: null, tour: null })
  show(null)
  skipTo(hour, name, say)
  travel(at.p, at.heading)
}

export function explore(id: string) {
  const o = outingById(id)
  if (!o) return
  const game = useGame.getState(), save = useSave.getState(), found = o.id === 'hunt' ? hunt() : null
  if (o.fest) save.put({ fest: true })
  game.set({ weather: o.weather ?? 'clear' })
  arrive(found?.at ?? (typeof o.to === 'string' ? TRAVEL.find((t) => t.id === o.to)! : o.to), o.name, found?.say ?? o.say, o.dark && isNight(game.hour) ? undefined : o.hour)
  if (o.lap) startLap()
  if (o.talk) talkTo(o.talk)
  if (save.outings.includes(o.id)) return
  const outings = [...save.outings, o.id]
  save.put({ outings })
  gainXp(15, 'New memory')
  if (OUTINGS.every((x) => outings.includes(x.id))) award('outings')
}

export function surprise() {
  const { visited } = useGame.getState(), fresh = TRAVEL.filter((t) => !visited.includes(t.id)), from = fresh.length ? fresh : TRAVEL
  const t = from[Math.floor(Math.random() * from.length)]
  arrive(t, t.name, fresh.length ? 'A spot you have not visited yet.' : 'Welcome back to a familiar corner.')
}

export const askedFor = (search: string) => outingById(new URLSearchParams(search).get('see') ?? '')
export function linkTo(id: string | null, here: string): string {
  const url = new URL(here)
  url.search = url.hash = ''
  if (id) url.searchParams.set('see', id)
  return url.href
}
