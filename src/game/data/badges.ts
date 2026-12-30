export interface Badge { id: string; name: string; how: string; glyph: Glyph }
export type Glyph = 'gate' | 'clan' | 'shoe' | 'sun' | 'shirt' | 'leaf' | 'token' | 'fall' | 'cup' | 'instincts' | 'jali' | 'ball' | 'bat' | 'book' | 'map' | 'moon' | 'clock' | 'star'
export const BADGES: readonly Badge[] = [
  { id: 'first-day', name: '4 Years in 5 Minutes', how: 'Finish the homecoming story', glyph: 'gate' },
  { id: 'on-time', name: 'Golden hour farewell', how: 'Reach Clock Tower sunset and Main Auditorium farewell', glyph: 'clock' },
  { id: 'clan', name: 'House pride', how: 'Earn 150 house points', glyph: 'clan' },
  { id: 'early', name: 'Second tiffin', how: 'Order a plate at Main Canteen for Pongal', glyph: 'sun' },
  { id: 'laundry', name: 'One sock short', how: 'Finish a hostel laundry run', glyph: 'shirt' },
  { id: 'green', name: 'Batch historian', how: 'Walk the Alumni Avenue plaques (1996–2027)', glyph: 'leaf' },
  { id: 'three', name: 'Three SSN pillars', how: 'Find Knowledge, Innovation and Fellowship', glyph: 'token' },
  { id: 'failures', name: 'Lab record cleared', how: 'Pass the SSN Campus Trivia Quiz', glyph: 'fall' },
  { id: 'chai', name: 'Kiosk runner', how: "Get the Ashwin's & Tea Stall order right", glyph: 'cup' },
  { id: 'instincts', name: 'Instincts night', how: 'Land three rings after dark at Clock Tower Park', glyph: 'instincts' },
  { id: 'jali', name: 'Crest restorer', how: 'Solve the SSN Crest Tile puzzle', glyph: 'jali' },
  { id: 'hoops', name: 'Nothing but net', how: 'Score four of eight free throws on Court 1', glyph: 'ball' },
  { id: 'rally', name: 'Stadium rally', how: 'Hold a twelve-shot rally against Sundal', glyph: 'bat' },
  { id: 'sutras', name: 'Exam grind survivor', how: 'Study inside the Central Library', glyph: 'book' },
  { id: 'walk-1', name: 'First kilometre', how: 'Walk 1 km on campus', glyph: 'shoe' },
  { id: 'walk-10', name: 'Ten down', how: 'Walk 10 km on campus', glyph: 'shoe' },
  { id: 'walk-42', name: 'OMR marathon', how: 'Walk 42 km on campus', glyph: 'shoe' },
  { id: 'walk-100', name: 'The hundred', how: 'Walk 100 km across campus', glyph: 'star' },
  { id: 'explorer', name: 'Knows every shortcut', how: 'Visit every outdoor landmark on the map', glyph: 'map' },
  { id: 'outings', name: 'All 19 memories', how: 'Try every outing in Explore', glyph: 'star' },
  { id: 'collector', name: 'Puff & chai legend', how: 'Find all 40 puffs, filter coffees and crest tiles', glyph: 'cup' },
  { id: 'night-owl', name: 'Clock Tower night owl', how: 'Stay out on campus past 2:00 AM', glyph: 'moon' },
]
export const badgeById = (id: string) => BADGES.find((b) => b.id === id)
