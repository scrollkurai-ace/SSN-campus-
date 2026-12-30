import { uiChime, useEnv } from '../env'
import { playerPose, standUp, teleport, usePlayerState } from '../player'
import { savingFailed } from '../state/device'
import { useGame } from '../state/store'
import type { P3 } from '../types'
import { ALUMNI_AVENUE_ANCHOR } from '../data/ssnMapLayout'
import { missingAt, missingFor, useInteriors } from '../world/nearInteriors'
import { PLACES, roomById } from '../world/rooms'
import type { Actor } from './crowd/actors'
import { badgeById } from './data/badges'
import { CLANS, clanById, type ClanId } from './data/clans'
import { COLLECTIBLES } from './data/collectibles'
import { dialogueFor } from './dialogue'
import type { Meal } from './data/menu'
import { npcById, type NpcId } from './data/npcs'
import { HOSTELS, spotOf, type Spot } from './data/places'
import { QUESTS, questById, type Quest, type QuestId, type Step } from './data/quests'
import { WALK_BADGES, counted, currentStep, hoursOn, isActive, isDone, levelFor, matches, type MiniId } from './rules'
import { countersOf, progress, useSave } from './save'
import { resetAim, show, toast, useSession, type Talk } from './session'

const game = () => useGame.getState()
const save = () => useSave.getState()

export function gainXp(amount: number, title?: string, text?: string, guess?: boolean) {
  if (amount <= 0) return
  const before = levelFor(game().xp).number
  game().addXp(amount)
  if (title) toast({ kind: 'xp', title, text, xp: amount, guess })
  const now = levelFor(game().xp)
  if (now.number > before) {
    toast({ kind: 'badge', title: `Level ${now.number}: ${now.name}`, text: 'Kalavakkam feels even more like home.' })
    uiChime('success')
  }
}
export function award(id: string) {
  if (game().badges.includes(id)) return
  game().award(id)
  const b = badgeById(id)
  if (b) toast({ kind: 'badge', title: `Badge: ${b.name}`, text: b.how })
  uiChime('success')
}
export function earnClan(points: number) {
  const s = save()
  if (points > 0 && s.clan) s.put({ clanPoints: s.clanPoints + points })
}

export function skipTo(hour: number, title: string, text: string) {
  const s = save()
  s.put({ clock: s.clock + hoursOn(game().hour, hour) })
  useSession.setState({ card: { title, text } })
  game().setHour(hour)
}

function enter(quest: Quest, step: Step) {
  if (step.clock) skipTo(step.clock.hour, step.clock.note, step.text)
  const s = save()
  if (quest.id === 'chai') useSession.setState({ cooling: step.id === 'bring' ? 130 : null })
  if (step.id === 'wait') s.put({ laundryAt: s.clock })
}

export function follow(id: string | null) { save().put({ following: id }) }
export function startQuest(id: QuestId, aside = false) {
  const q = questById(id)!, p = progress()
  if (p[id] === undefined) {
    if (id === 'story') teleport(PLACES[0].spawn, PLACES[0].heading)
    game().set({ questStep: { ...p, [id]: 0 } })
    uiChime('tap')
    enter(q, q.steps[0])
  }
  if (!aside || !save().following) follow(id)
  settle()
}
export function replay(id: QuestId) {
  const { [id]: _, ...rest } = progress()
  game().set({ questStep: rest })
  if (id === 'laundry') save().put({ laundryAt: null })
  startQuest(id)
}

const rewarded = (q: Quest) => game().badges.includes(q.badge)
function advance(q: Quest, step: Step) {
  const paid = rewarded(q)
  game().advanceQuest(q.id)
  uiChime(isDone(q, progress()) ? 'success' : 'collect')
  if (!paid) gainXp(step.xp, 'Memory unlocked')
  const next = currentStep(q, progress())
  if (next) { enter(q, next); return }
  finish(q, paid)
}
function finish(q: Quest, paid: boolean) {
  toast({ kind: 'quest', title: `${q.title}: done`, text: q.end, xp: paid ? undefined : q.xp })
  if (!paid) { gainXp(q.xp); earnClan(q.clan) }
  award(q.badge)
  if (q.id === 'chai') useSession.setState({ cooling: null })
  if (q.id === 'story') { award('on-time'); show('finale') }
  if (save().following === q.id) follow(QUESTS.find((x) => isActive(x, progress()) && x.id !== 'walk')?.id ?? null)
}

export function emit(event: string, value = 0) {
  for (const q of QUESTS) {
    const step = currentStep(q, progress())
    if (step && matches(step, event, value)) advance(q, step)
  }
  settle()
}
export function settle() {
  const { laundryAt, clock } = save()
  if (isStep('laundry', 'wait') && (laundryAt === null || laundryAt > clock)) save().put({ laundryAt: clock })
  const have = countersOf(save())
  for (const q of QUESTS) {
    const step = currentStep(q, progress())
    if (step && counted(step, have)) advance(q, step)
  }
}
export const isStep = (quest: QuestId, step: string) => currentStep(questById(quest)!, progress())?.id === step

export function open(talk: Talk) { useSession.setState({ talk }) }
export function closeTalk() {
  const { talk } = useSession.getState()
  if (!talk) return
  useSession.setState({ talk: null })
  talk.onEnd?.()
}
export function talkTo(id: NpcId) {
  const npc = npcById(id)
  uiChime('tap')
  open({ actor: npc.name, name: npc.name, role: npc.role, onEnd: () => emit(`talk:${id}`), ...dialogueFor(id) })
}
export function chatWith(a: Actor) {
  uiChime('tap')
  const line = a.lines[Math.floor(Math.random() * a.lines.length)] ?? 'Good to see you back at SSN!'
  open({ actor: a.name, name: a.name, role: 'Campus regular', lines: [line] })
}
export function joinClan(id: ClanId) {
  const s = save()
  if (s.clan === id) return
  s.put({ clan: id })
  toast({ kind: 'quest', title: `${clanById(id).name} house`, text: clanById(id).motto })
  if (progress().clan === undefined) startQuest('clan', true)
  emit('clan')
}
export const clanOf = (npc: string) => CLANS.find((c) => c.captain === npc)

export function eat(meal: Meal | 'snack', dish: string, line: string) {
  const s = save(), [last, at] = s.lastMeal.split('@'), again = last === meal && s.clock - Number(at) < 3
  toast({ kind: 'note', title: dish, text: line })
  if (meal === 'snack') return
  s.put({ lastMeal: `${meal}@${s.clock.toFixed(2)}`, meals: s.meals + 1 })
  if (!again) gainXp(10)
  emit(`meal:${meal}`)
}

export function openMini(id: MiniId) {
  const night = game().hour >= 18.5 || game().hour < 5
  resetAim()
  useSession.setState({ talk: null, panel: null, mini: { id, phase: 'ready', score: 0, left: 0, night, message: '' } })
}
export const patchMini = (patch: Partial<NonNullable<ReturnType<typeof useSession.getState>['mini']>>) =>
  useSession.setState((s) => (s.mini ? { mini: { ...s.mini, ...patch } } : {}))
export function endMini(score: number, max: number) {
  const { mini } = useSession.getState(), s = save()
  if (!mini || mini.phase === 'over') return
  const best = s.best[mini.id] ?? 0
  if (score > best) s.put({ best: { ...s.best, [mini.id]: score } })
  patchMini({ phase: 'over', score })
  const share = max > 0 ? score / max : 0
  if (score > 0) {
    gainXp(Math.round(6 + 14 * share), score > best ? 'New best' : 'Good round')
    earnClan(Math.round(5 + 25 * share))
  }
  emit(`mini:${mini.id}`, score)
  if (mini.id === 'ring' && mini.night) emit('mini:ring-night', score)
  settle()
}
export const closeMini = () => useSession.setState({ mini: null })

const FIND_LABEL = { puff: 'Veg puff found', chai: 'Filter coffee found', tile: 'Crest tile found' } as const
export function pick(id: string) {
  const c = COLLECTIBLES.find((x) => x.id === id)
  if (!c || !game().collect(id, 5)) return
  const found = game().collected.length
  toast({ kind: 'find', title: FIND_LABEL[c.kind], text: `${c.where}. ${found} of ${COLLECTIBLES.length}`, xp: 5 })
  uiChime('collect')
  if (COLLECTIBLES.every((x) => game().collected.includes(x.id))) award('collector')
}
export function takeToken(id: string, name: string, meaning: string) {
  const s = save()
  if (s.tokens.includes(id)) return
  s.put({ tokens: [...s.tokens, id] })
  toast({ kind: 'find', title: name, text: meaning })
  uiChime('collect')
  if (progress().tokens === undefined) startQuest('tokens', true)
  settle()
}
export function sawPlace(id: string, name: string, xp: number, guess: boolean) {
  if (game().visited.includes(id)) return
  game().visit(id)
  gainXp(xp, `Found: ${name}`, undefined, guess)
  if (PLACES.every((p) => game().visited.includes(p.id))) award('explorer')
}
export function addMetres(metres: number) {
  const s = save(), total = s.metres + metres
  s.put({ metres: total })
  for (const [at, badge] of WALK_BADGES) if (total >= at && !game().badges.includes(badge)) {
    if (badge !== 'walk-100') { award(badge); gainXp(Math.round(20 + at / 200)) }
  }
}

let landing: { p: P3; heading: number; back: P3; at: number; reached?: boolean } | null = null
export function travel(p: P3, heading: number, back?: P3) {
  const { x, y, z } = playerPose.position
  if (usePlayerState.getState().sitting) standUp()
  teleport(p, heading)
  landing = { p, heading, back: back ?? (missingAt(x, y, z) ? PLACES[0].spawn : [x, y, z]), at: performance.now() }
  opening()
}
function opening() {
  const name = landing ? missingFor(landing.p)?.building.name ?? null : null
  if (useSession.getState().opening !== name) useSession.setState({ opening: name })
}
const LOAD_PATIENCE = 25_000
let shut: string | null = null
export function checkLanding() {
  const now = performance.now(), { x, y, z } = playerPose.position
  if (!landing) {
    if (playerPose.ready && missingAt(x, y + 0.5, z)) landing = { p: [x, y, z], heading: playerPose.heading, back: PLACES[0].spawn, at: now }
    else sayShut(x, y, z)
    return opening()
  }
  if (Math.hypot(x - landing.p[0], z - landing.p[2]) < 4) landing.reached = true
  else if (landing.reached || now - landing.at > 1500) { landing = null; return opening() }
  const waited = now - landing.at, missing = missingFor(landing.p)
  if (!missing) {
    if (waited > 700 && playerPose.grounded) landing = null
    else if (waited > LOAD_PATIENCE) landing = null
    return opening()
  }
  if (useInteriors.getState().phase[missing.id] === 'failed' || waited > LOAD_PATIENCE) {
    teleport(landing.back, playerPose.heading)
    toast({ kind: 'note', title: 'That room did not load', text: 'Check your connection, then reload the page. You will start from here.', reload: true })
    landing = null
  }
  opening()
}
function sayShut(x: number, y: number, z: number) {
  const reach = 1, h = playerPose.heading, next = missingAt(x - Math.sin(h) * reach, y + 0.5, z - Math.cos(h) * reach)
  if (next?.id === shut) return
  shut = next?.id ?? null
  if (next) toast(useInteriors.getState().phase[next.id] === 'failed'
    ? { kind: 'note', title: 'This room did not load', text: 'Check your connection, then reload the page. You will start from here.', reload: true }
    : { kind: 'note', title: 'Still opening', text: 'This building is loading. The door opens in a moment.' })
}

export function use(id: string) {
  const s = save()
  if (id === 'plant') s.put({ saplings: [...s.saplings.slice(-(SAPLING_SPOTS - 1)), { slot: (s.saplings.at(-1)?.slot ?? -1) + 1, at: s.clock }] })
  if (id === 'library-notes') toast({ kind: 'note', title: 'Exam grind notes', text: 'Clean diagrams, highlighted margins, and a sticky note that says "start earlier next semester."' })
  if (id === 'plaque-1996') toast({ kind: 'note', title: `${ALUMNI_AVENUE_ANCHOR.plaques[0].year} · ${ALUMNI_AVENUE_ANCHOR.plaques[0].title}`, text: ALUMNI_AVENUE_ANCHOR.plaques[0].note })
  if (id === 'plaque-2027') {
    const last = ALUMNI_AVENUE_ANCHOR.plaques[ALUMNI_AVENUE_ANCHOR.plaques.length - 1]
    toast({ kind: 'note', title: `${last.year} · ${last.title}`, text: last.note })
  }
  emit(`use:${id}`)
}
export const SAPLING_SPOTS = 6

export function begin(mode: 'story' | 'roam' | 'tour', fresh: boolean) {
  const s = save()
  s.put({ started: true })
  if (savingFailed()) toast({ kind: 'note', title: 'Progress cannot be saved here', text: 'This browser has no room left for it. You can still play until you close the page.' })
  show(null)
  if (mode === 'tour') return useSession.setState({ tour: 0 })
  if (fresh) teleport(PLACES[0].spawn, PLACES[0].heading)
  if (mode === 'story') {
    if (progress().story === undefined) startQuest('story')
    else follow(isDone(questById('story')!, progress()) ? s.following : 'story')
  }
}
export function eraseAll() {
  const { avatar, quality, muted, view } = game(), { season, calm, pace } = save()
  game().reset()
  game().set({ avatar, quality, muted, view })
  save().wipe()
  save().put({ season, calm, pace })
  useSession.setState({ talk: null, mini: null, tour: null, cooling: null, toasts: [], panel: 'start' })
  usePlayerState.setState({ riding: null, parked: {} })
  teleport(PLACES[0].spawn, PLACES[0].heading)
}
export function placeLaundry() {
  const { laundry: [x, z], counter, lobby } = HOSTELS[save().hostel], bonda = npcById('bonda'), { p } = bonda
  p[0] = x; p[1] = roomById(lobby).spawn[1]; p[2] = z
  bonda.heading = counter
}
export function applySeason() { useEnv.getState().setSeason(save().season) }
export const targetOf = (step: Step): Spot | null => (step.spot ? step.spot.startsWith('npc:') ? npcSpot(step.spot.slice(4)) : spotOf(step.spot, save().hostel) : null)
const rooms: Record<string, string> = {
  kesari: 'cse-lobby', sambar: 'main-canteen', avial: 'main-canteen', rasam: 'library',
  murukku: 'cse-lab', sundal: 'stadium-courts', paniyaram: 'it-lobby',
}
const front: Record<string, [number, number]> = { sambar: [0, 1.4], avial: [0, 1.4], bajji: [1.2, 0] }
function npcSpot(id: string): Spot {
  if (id === 'bonda') placeLaundry()
  const n = npcById(id), d = front[id] ?? [0, 0]
  return { p: [n.p[0] + d[0], n.p[1], n.p[2] + d[1]] as P3, name: n.name, room: id === 'bonda' ? HOSTELS[save().hostel].lobby : rooms[id] }
}
