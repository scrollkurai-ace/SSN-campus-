import type { NpcId } from './npcs'

export interface Step {
  id: string; text: string; hint: string; spot: string | null; on: string
  need?: number; label?: string; xp: number; clock?: { hour: number; note: string }
}
export type QuestId =
  | 'story' | 'clan' | 'walk' | 'breakfast' | 'laundry' | 'sapling' | 'tokens' | 'failures' | 'chai' | 'instincts' | 'jali' | 'hoops' | 'rally' | 'sutras'
export interface Quest {
  id: QuestId; title: string; blurb: string; giver?: NpcId
  steps: readonly Step[]; xp: number; clan: number; badge: string; end: string
}

export const QUESTS: readonly Quest[] = [
  {
    id: 'story', title: '4 Years in 5 Minutes', xp: 250, clan: 0, badge: 'first-day',
    blurb: 'OMR Main Gate (east) to Main Auditorium Farewell across the real Kalavakkam campus.',
    end: 'Four years in five minutes. The Clock Tower lights are still on whenever you want to come back.',
    steps: [
      { id: 'gate', text: 'Walk past the OMR Main Gate to the Central Fountain', hint: 'Head straight west down the flower-lined boulevard to Clock Tower Park.', spot: 'at:fountain', on: 'reach:fountain', xp: 20, clock: { hour: 8, note: 'Year 1 · 8:00 AM' } },
      { id: 'guide', text: 'Meet Filter inside the OMR Main Gate', hint: 'She is waving right inside the east entrance avenue.', spot: 'npc:filter', on: 'talk:filter', xp: 30 },
      { id: 'dept', text: 'Check in at the CSE & IT Department Blocks', hint: 'IT sits right beside CSE—follow Alumni Avenue west and dip south.', spot: 'npc:kesari', on: 'talk:kesari', xp: 40, clock: { hour: 10, note: 'Year 2 · Morning Lab' } },
      { id: 'canteen', text: 'Visit Ashwins Store or Main Canteen', hint: 'Ashwins sits right north of Clock Tower; Main Canteen is right beside the Sports Complex.', spot: 'npc:sambar', on: 'meal', xp: 40, clock: { hour: 13, note: 'Year 3 · Lunch Break' } },
      { id: 'clock', text: 'Catch sunset at Clock Tower Park', hint: 'Head back west to (0, 0) as golden hour lights up the dials.', spot: 'at:clock-tower', on: 'reach:clock-tower', xp: 60, clock: { hour: 17.5, note: 'Year 4 · Golden Hour' } },
      { id: 'farewell', text: 'Walk to the Main Auditorium for Farewell', hint: 'East lawn north of Alumni Avenue. Step inside for one last bow.', spot: 'at:farewell-stage', on: 'reach:farewell-stage', xp: 60, clock: { hour: 19, note: 'Farewell Evening' } },
    ],
  },
  {
    id: 'clan', title: 'Pick your river house', giver: 'idiyappam', xp: 80, clan: 0, badge: 'clan',
    blurb: 'Kaveri, Vaigai, Palar or Bhavani. Choose a house and earn points across campus.',
    end: 'Your house banner is flying high in Clock Tower Park.',
    steps: [
      { id: 'join', text: 'Join a house at the corner in Clock Tower Park', hint: 'The four captains stand together on the south-west lawn.', spot: 'at:clans', on: 'clan', xp: 30 },
      { id: 'points', text: 'Earn 150 points for your house', hint: 'Hoops, table tennis, trivia, and ring toss pay fastest.', spot: null, on: 'have:clanPoints', need: 150, xp: 40 },
    ],
  },
  {
    id: 'walk', title: 'The 100 km alumni walk', giver: 'halwa', xp: 1000, clan: 200, badge: 'walk-100',
    blurb: 'Real footsteps only across Kalavakkam—no scooters, no fast travel.',
    end: 'One hundred kilometres of SSN & SNU memories. Pure legend.',
    steps: [{ id: 'metres', text: 'Walk 100 km around campus', hint: 'One Campus Dash ring loop is 619.8 m. Badges at 1, 10 and 42 km too.', spot: null, on: 'have:metres', need: 100_000, xp: 0 }],
  },
  {
    id: 'breakfast', title: 'One plate for Pongal', giver: 'pongal', xp: 60, clan: 20, badge: 'early',
    blurb: 'Pongal slept past the morning bell again. Order a hot plate at Main Canteen.',
    end: 'Crispy dosa, hot sambar. Pongal claims they smelled it from Clock Tower Park.',
    steps: [{ id: 'eat', text: 'Eat a plate at Main Canteen', hint: 'Right beside the Sports Complex—talk to Egg Puff or Samosa.', spot: 'npc:sambar', on: 'meal', xp: 40 }],
  },
  {
    id: 'laundry', title: 'Hostel laundry run', giver: 'bonda', xp: 60, clan: 20, badge: 'laundry',
    blurb: 'The chair in your hostel room is officially a folded mountain. Time for a run.',
    end: 'Fresh shirts back from the desk. Still mysteriously missing one sock.',
    steps: [
      { id: 'bag', text: 'Pick up the laundry bag from your hostel room', hint: 'Visit your chosen hostel (GH2 or LH2).', spot: 'hostel:room', on: 'use:laundry-bag', label: 'Pick up the laundry bag', xp: 15 },
      { id: 'drop', text: 'Drop the bag at the hostel laundry desk', hint: 'Downstairs in your hostel lobby with Bonda.', spot: 'hostel:laundry', on: 'use:laundry-drop', label: 'Hand over the bag', xp: 15 },
      { id: 'wait', text: 'Wait three game hours while it washes', hint: 'Play evening cricket at Mech Grounds, grab coffee, or rest.', spot: null, on: 'have:laundryHours', need: 3, xp: 10 },
      { id: 'collect', text: 'Collect your clean clothes', hint: 'Same lobby desk, lighter bag.', spot: 'hostel:laundry', on: 'use:laundry-collect', label: 'Collect your clothes', xp: 20 },
    ],
  },
  {
    id: 'sapling', title: 'Alumni Avenue plaque tour', giver: 'pazham', xp: 70, clan: 25, badge: 'green',
    blurb: 'Walk Alumni Avenue from the 1996 Founding Batch to 2027 and plant one sapling.',
    end: 'Every batch left shade for the next. Now yours is in the soil too.',
    steps: [
      { id: 'ask', text: 'Talk to Pazham on Alumni Avenue', hint: 'Midway along the tree-lined walkway east of Clock Tower.', spot: 'npc:pazham', on: 'talk:pazham', xp: 15 },
      { id: 'p1996', text: 'Read the 1996 Founding Batch plaque', hint: 'West end of Alumni Avenue.', spot: 'at:plaque-1996', on: 'use:plaque-1996', label: 'Read 1996 plaque', xp: 15 },
      { id: 'p2027', text: 'Read the 2027 Batch plaque', hint: 'East end of Alumni Avenue.', spot: 'at:plaque-2027', on: 'use:plaque-2027', label: 'Read 2027 plaque', xp: 15 },
      { id: 'plant', text: 'Plant an alumni sapling along Alumni Avenue', hint: 'Use the marked soil patch midway along the avenue.', spot: 'at:alumni-plaque', on: 'use:plant', label: 'Plant the sapling', xp: 25 },
    ],
  },
  {
    id: 'tokens', title: 'Knowledge, Innovation, Fellowship', giver: 'filter', xp: 90, clan: 30, badge: 'three',
    blurb: 'Three SSN pillars tucked inside Central Library, iFound, and Clock Tower Park.',
    end: 'Knowledge, Innovation, and Fellowship—all three carried in one pocket.',
    steps: [{ id: 'find', text: 'Find the three pillar tokens', hint: 'Circular Library, iFound lobby, and Clock Tower Park south-east lawn.', spot: null, on: 'have:tokens', need: 3, xp: 50 }],
  },
  {
    id: 'failures', title: 'SSN Campus Trivia Quiz', giver: 'paniyaram', xp: 70, clan: 25, badge: 'failures',
    blurb: 'Ten rotating questions on SSN, OMR, Chennai, and engineering milestones. Score four of five.',
    end: 'Lab record signed without a single correction!',
    steps: [{ id: 'quiz', text: 'Get four of five right in the SSN Trivia Quiz', hint: 'Find Paniyaram inside the IT Department lobby.', spot: 'npc:paniyaram', on: 'mini:quiz', need: 4, xp: 40 }],
  },
  {
    id: 'chai', title: 'Ashwins Store order', giver: 'mysorepak', xp: 70, clan: 25, badge: 'chai',
    blurb: 'Mysorepak reads the order once. Sprint north past Clock Tower to Bajji and carry it back steaming.',
    end: 'Order spot-on, decoction still piping hot. Official coffee runner status unlocked.',
    steps: [
      { id: 'hear', text: "Take Mysorepak's order in Clock Tower Park", hint: 'South lawn of Clock Tower Park.', spot: 'npc:mysorepak', on: 'talk:mysorepak', xp: 10 },
      { id: 'order', text: 'Place the order at Ashwins Store', hint: 'Immediately north of Clock Tower Park—run by Bajji.', spot: 'npc:bajji', on: 'order', xp: 25 },
      { id: 'bring', text: 'Bring it back to Mysorepak while hot', hint: 'Two minutes on the clock—straight south past the monolith!', spot: 'npc:mysorepak', on: 'talk:mysorepak', xp: 25 },
    ],
  },
  {
    id: 'instincts', title: 'Instincts night ring toss', giver: 'laddu', xp: 90, clan: 40, badge: 'instincts',
    blurb: 'Lanterns glow in Clock Tower Park after dusk. Land three rings at night for the prize.',
    end: 'Three rings landed! Laddu hands over a canteen coupon and zero excuses.',
    steps: [{ id: 'toss', text: 'Land three rings after dark at Clock Tower Park', hint: 'East lawn of Clock Tower Park. Practise by day or jump to dusk.', spot: 'npc:laddu', on: 'mini:ring-night', need: 3, xp: 50 }],
  },
  {
    id: 'jali', title: 'SSN Crest Tile puzzle', giver: 'kozhukattai', xp: 70, clan: 25, badge: 'jali',
    blurb: 'Turn the carved crest tiles until every border line connects seamlessly.',
    end: 'Every line clicks cleanly into place.',
    steps: [{ id: 'solve', text: 'Restore the crest tile panel with Kozhukattai', hint: 'Outside CSE & IT plaza.', spot: 'npc:kozhukattai', on: 'mini:jali', need: 1, xp: 40 }],
  },
  {
    id: 'hoops', title: 'Court 1 free throws', giver: 'vada', xp: 70, clan: 30, badge: 'hoops',
    blurb: 'Eight north-facing free throws beside Mech Grounds. Loser buys rose milk.',
    end: 'Swish! Vada is heading to Ashwin’s for chilled rose milk.',
    steps: [{ id: 'shoot', text: 'Score four baskets out of eight on Court 1', hint: 'Just north of Mech Grounds.', spot: 'npc:vada', on: 'mini:hoops', need: 4, xp: 40 }],
  },
  {
    id: 'rally', title: 'Indoor Stadium rally', giver: 'sundal', xp: 70, clan: 30, badge: 'rally',
    blurb: 'Sundal claims to be undefeated since Invente finals. Keep a twelve-shot rally alive.',
    end: 'Sundal blames the stadium floodlights. Everyone knows better.',
    steps: [{ id: 'play', text: 'Keep a twelve-shot rally going in Sports Complex', hint: 'North-west beside Ladies Hostel and the Cricket Field.', spot: 'npc:sundal', on: 'mini:rally', need: 12, xp: 40 }],
  },
  {
    id: 'sutras', title: 'Library exam grind', giver: 'rasam', xp: 70, clan: 25, badge: 'sutras',
    blurb: 'One last revision loop inside the circular Central Library.',
    end: 'Syllabus skimmed, notes bookmarked, ready for morning coffee.',
    steps: [
      { id: 'read', text: 'Review the syllabus notes in Central Library', hint: 'Ground-floor reading zone straight past Rasam’s desk.', spot: 'at:library-notes', on: 'use:library-notes', label: 'Read exam notes', xp: 25 },
      { id: 'climb', text: 'Head up to the Library reading gallery', hint: 'Take the lift or stair to level 1.', spot: 'at:library-top', on: 'reach:library-top', xp: 30 },
    ],
  },
]
export const questById = (id: string): Quest | undefined => QUESTS.find((q) => q.id === id)
export const SIDE_QUESTS = QUESTS.filter((q) => q.id !== 'story')
