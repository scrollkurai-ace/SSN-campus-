/** South-Indian SSN Canteen & Ashwin's menu. All items invented for the alumni walk. */
export type Meal = 'breakfast' | 'lunch' | 'dinner'
export const DISHES: Record<Meal, readonly { name: string; line: string }[]> = {
  breakfast: [
    { name: 'Idli-Sambar with chutney', line: 'Soft idlis, hot sambar, straight before the 8 AM bell.' },
    { name: 'Masala Dosa with podi', line: 'Crispy edges and a generous spoon of gunpowder ghee.' },
    { name: 'Pongal and medu vada', line: 'Peppery pongal—guaranteed nap during the second hour.' },
  ],
  lunch: [
    { name: 'Sambar Rice and appalam', line: 'Classic canteen comfort after a morning lab marathon.' },
    { name: 'Curd Rice with pickle', line: 'Cold, calm, and the undefeated champion of Chennai summers.' },
    { name: 'Mini Veg Meals', line: 'Rice, sambar, rasam, poriyal, and a second round of papadam.' },
  ],
  dinner: [
    { name: 'Masala Dosa and filter coffee', line: 'Crispy roast and brass-tumbler kaapi as the breeze rolls in.' },
    { name: 'Sambar Rice and curd rice', line: 'Simple hostel-night duo. Never lets you down.' },
    { name: 'Idli-Sambar with filter coffee', line: 'Light dinner before late-night record writing.' },
  ],
}

export type ItemId = 'coffee' | 'puff' | 'samosa' | 'dosa' | 'rosemilk' | 'lemon'
export const CHAI_MENU: readonly { id: ItemId; name: string; note: string }[] = [
  { id: 'coffee', name: 'Filter coffee', note: 'Strong decoction, frothy tumbler' },
  { id: 'puff', name: 'Veg puff', note: 'Flaky, straight out of the oven' },
  { id: 'samosa', name: 'Samosa', note: 'Hot, mint chutney on the side' },
  { id: 'dosa', name: 'Masala dosa', note: 'Golden roast with sambar' },
  { id: 'rosemilk', name: 'Rose milk', note: 'Chilled pink nostalgia' },
  { id: 'lemon', name: 'Lemon juice', note: 'Sweet-salt coastal lifesaver' },
]
export type Order = Partial<Record<ItemId, number>>
export const ORDERS: readonly Order[] = [
  { coffee: 2, puff: 1, rosemilk: 1 },
  { coffee: 1, samosa: 3, lemon: 1 },
  { dosa: 2, coffee: 2 },
  { puff: 2, rosemilk: 2, lemon: 1 },
]
export const orderText = (o: Order) => {
  const parts = CHAI_MENU.filter((m) => o[m.id]).map((m) => `${o[m.id]} ${m.name.toLowerCase()}`)
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]
}
export const sameOrder = (a: Order, b: Order) => CHAI_MENU.every((m) => (a[m.id] ?? 0) === (b[m.id] ?? 0))
