/** Four neutral South-Indian river houses invented for SSN Campus World. */
export type ClanId = 'kaveri' | 'vaigai' | 'palar' | 'bhavani'
export interface Clan { id: ClanId; name: string; color: string; ink: string; motto: string; captain: string }
export const CLANS: readonly Clan[] = [
  { id: 'kaveri', name: 'Kaveri', color: '#0b3d91', ink: '#ffffff', motto: 'Steady current, bright finish.', captain: 'idiyappam' },
  { id: 'vaigai', name: 'Vaigai', color: '#c97b1e', ink: '#141b26', motto: 'Small squad, big fest energy.', captain: 'appam' },
  { id: 'palar', name: 'Palar', color: '#2b7a5e', ink: '#ffffff', motto: 'Build it clean, build it to last.', captain: 'puttu' },
  { id: 'bhavani', name: 'Bhavani', color: '#9c3a5a', ink: '#ffffff', motto: 'Loud cheers at every whistle.', captain: 'payasam' },
]
export const isClan = (v: unknown): v is ClanId => CLANS.some((c) => c.id === v)
export const clanById = (id: ClanId) => CLANS.find((c) => c.id === id)!
export const CLAN_GOAL = 150
