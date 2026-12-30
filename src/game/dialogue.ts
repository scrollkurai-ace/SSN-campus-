import { useGame } from '../state/store'
import { clanById, type ClanId } from './data/clans'
import { DISHES, ORDERS, orderText, type Meal } from './data/menu'
import type { NpcId } from './data/npcs'
import { HOSTELS, type HostelId } from './data/places'
import { questById, type QuestId } from './data/quests'
import { eat, isStep, joinClan, openMini, replay, skipTo, startQuest } from './director'
import { isActive, isDone } from './rules'
import { progress, useSave } from './save'
import { show, useSession, type Option, type Talk } from './session'

type Says = Pick<Talk, 'lines' | 'options'>
const hour = () => useGame.getState().hour
const notStarted = (id: QuestId) => progress()[id] === undefined
const done = (id: QuestId) => isDone(questById(id)!, progress())
const active = (id: QuestId) => isActive(questById(id)!, progress())
const start = (id: QuestId, label = "Yes, let's do it"): Option => ({ label, strong: true, act: () => startQuest(id) })
const later: Option = { label: 'Maybe later' }
const bye: Option = { label: 'See you around' }
const reply = (talk: Talk | null, lines: string[], options?: Option[]): Talk => ({ actor: talk?.actor ?? '', name: talk?.name ?? '', role: talk?.role ?? '', onEnd: talk?.onEnd, lines, options })
const current = () => useSession.getState().talk

const MEALS: Record<Meal, string> = { breakfast: 'Tiffin', lunch: 'Lunch', dinner: 'Dinner' }
const cooking = (h: number): Meal => (h >= 5 && h < 11 ? 'breakfast' : h >= 11 && h < 17 ? 'lunch' : 'dinner')
function counter(): Says {
  const meal = cooking(hour())
  return {
    lines: ["If you don't grab an egg puff before 11 AM, they're gone.", `${MEALS[meal]} is piping hot! Grab a plate—what'll it be?`],
    options: DISHES[meal].map((d): Option => ({ label: d.name, act: () => eat(meal, d.name, d.line) })),
  }
}

function tellOrder(): { lines: string[]; options: Option[] } {
  const order = ORDERS[Math.floor(Math.random() * ORDERS.length)]
  useSave.getState().put({ order })
  return {
    lines: [
      'No notes app—listen once!',
      `${orderText(order)}. Locked in?`,
      "From Bajji at Ashwins Store, immediately north of Clock Tower Park. Run it back hot!",
    ],
    options: [{ label: 'Got it—I think', strong: true }],
  }
}
function orderNow(begin: () => void): Talk {
  begin()
  const { lines, options } = tellOrder()
  return reply(current(), lines, options)
}

const pickHostel = (id: HostelId): Option => ({
  label: HOSTELS[id].name,
  act: () => {
    useSave.getState().put({ hostel: id })
    return reply(current(), [
      `${HOSTELS[id].name}! ${HOSTELS[id].note}`,
      'Check the lobby desk anytime you need Bonda for laundry.',
    ], [{ label: 'Awesome, thanks!', strong: true }])
  },
})
function captain(id: ClanId, pitch: string, own: string): Says {
  const { clan, clanPoints } = useSave.getState(), c = clanById(id)
  if (clan === id) return { lines: [own, `You have earned us ${clanPoints} points so far. Hoops, rally, and ring toss pay fastest.`], options: [bye] }
  if (clan) return { lines: [`Running with ${clanById(clan).name}? Friendly rivalry is on.`], options: [{ label: `Switch to ${c.name}`, act: () => joinClan(id) }, { label: 'Staying loyal!', strong: true }] }
  return { lines: [pitch, `${c.name} motto: "${c.motto}" Ready to join?`], options: [{ label: `Join ${c.name}`, strong: true, act: () => joinClan(id) }, { label: 'Let me meet the others' }] }
}
const game = (id: QuestId, mini: 'ring' | 'hoops' | 'rally' | 'jali' | 'quiz', label: string): Option => ({ label, strong: true, act: () => { if (notStarted(id)) startQuest(id); openMini(mini) } })
const again = (mini: 'ring' | 'hoops' | 'rally' | 'jali' | 'quiz', label = 'Play again'): Option => ({ label, strong: true, act: () => openMini(mini) })

export function dialogueFor(id: NpcId): Says {
  const save = useSave.getState()
  switch (id) {
    case 'filter':
      if (isStep('story', 'guide')) return {
        lines: [
          'Welcome back inside the east OMR gates! Look straight west toward Alumni Avenue and the Clock Tower.',
          'Main Canteen sits beside the Sports Complex, SNU Chennai is on the west edge, and Mech Grounds cricket kicks off at 5:30 PM.',
          'Drop into CSE Department first—Kesari has your hostel check-in ready.',
        ],
        options: [{ label: 'West to CSE!', strong: true }],
      }
      if (notStarted('tokens')) return {
        lines: [
          'Three SSN pillars keep returning in every reunion toast: Knowledge, Innovation, Fellowship.',
          'We hid three glowing tokens where each lives on this campus. Want to hunt them?',
        ],
        options: [start('tokens'), later],
      }
      if (active('tokens')) return { lines: [`${save.tokens.length} of 3 found. Think circular Library, iFound, and Clock Tower Park.`], options: [bye] }
      return { lines: ['Walking around like you never graduated. Love to see it.'], options: [bye] }
    case 'kesari':
      if (isStep('story', 'dept') || isStep('story', 'guide')) return {
        lines: [
          'CSE Department desk—attendance marked present for nostalgia!',
          'Pick which hostel flank you want for this visit.',
        ],
        options: [pickHostel('boys'), pickHostel('girls')],
      }
      return {
        lines: [`You are checked into ${HOSTELS[save.hostel].name}. Want to swap hostel courtyards?`],
        options: [...(['boys', 'girls'] as const).filter((h) => h !== save.hostel).map(pickHostel), { label: 'I am good here', strong: true }],
      }
    case 'sambar': return counter()
    case 'avial': return counter()
    case 'idiyappam': return captain('kaveri', 'Kaveri house—cool heads, sharp builds, zero panic before demos.', 'Steady current on deck! Good to see you.')
    case 'appam': return captain('vaigai', 'Vaigai house—tight squad, loud Instincts energy, best late-night ideas.', 'My favorite troubleshooter stopped by!')
    case 'puttu': return captain('palar', 'Palar house—we prototype fast and keep the lab records spotless.', 'Right on time. Bring those points home.')
    case 'payasam': return captain('bhavani', 'Bhavani house—loudest cheers at Mech Grounds and Court 1.', 'Loud and proud! Keep the streak rolling.')
    case 'pazham':
      if (isStep('sapling', 'ask')) return {
        lines: [
          'Walk Alumni Avenue slowly—read the 1996 Founding Batch plaque, then the 2027 plaque.',
          'Click or press E at any plaque to sign the live alumni guestbook, then plant one sapling.',
        ],
        options: [{ label: 'Will do!', strong: true }],
      }
      if (notStarted('sapling')) return {
        lines: [
          'Every shade tree along Alumni Avenue started as a sapling from a past batch.',
          'Want to walk the 32 batch plaques from 1996 to 2027 and plant one for yours?',
        ],
        options: [start('sapling', 'Start the plaque tour'), later],
      }
      if (done('sapling')) return { lines: ['Your sapling is settling right into the Kalavakkam breeze.'], options: [{ label: 'Walk it again', act: () => replay('sapling') }, bye] }
      return { lines: ['1996 west, 2027 east, sapling bed right midway along the avenue.'], options: [bye] }
    case 'rasam':
      if (notStarted('sutras')) return {
        lines: [
          'Circular library calm—finals week used to fill every desk upstairs.',
          'Want to do one quick revision loop downstairs, then up to the reading gallery?',
        ],
        options: [start('sutras', 'Let us revise'), later],
      }
      return { lines: ['Books, calm breeze, and zero traffic noise from OMR. Hard to beat.'], options: [bye] }
    case 'murukku':
      return {
        lines: [
          'Still feels like morning lab roll call, does it not?',
          'Pick something you genuinely want to build—the grades take care of themselves.',
        ],
        options: [bye],
      }
    case 'bajji':
      if (isStep('chai', 'order')) return {
        lines: ['Welcome to Ashwins Store! Mysore Pak send you? Tell me the order!'],
        options: [{ label: 'Place the order', strong: true, act: () => show('order') }, { label: 'Wait, let me remember' }],
      }
      if (isStep('chai', 'bring')) return { lines: ['Coffee is cooling! Jog south past Clock Tower!'], options: [{ label: 'Running!', strong: true }] }
      return {
        lines: ['Hot brass-tumbler filter coffee on the house? Nothing beats the 4 PM break.'],
        options: [{ label: 'Sip filter coffee', strong: true, act: () => eat('snack', 'Filter coffee', 'Strong decoction, frothy foam—instant reset.') }, bye],
      }
    case 'bonda':
      if (notStarted('laundry')) return {
        lines: [
          'That chair in your room has turned into a clothing tower again.',
          'Drop the laundry bag downstairs and pick it up fresh in three game hours.',
        ],
        options: [start('laundry', 'Fine, I will run laundry'), { label: 'Maybe tomorrow' }],
      }
      if (done('laundry')) return { lines: ['Missing sock? Never seen a sock in my life.'], options: [{ label: 'Another laundry run', act: () => replay('laundry') }, bye] }
      return { lines: ['Three game hours and the wash cycle finishes. Try Mech Grounds cricket meanwhile!'], options: [bye] }
    case 'vada':
      return done('hoops')
        ? { lines: ['Back for a rematch? My rose-milk budget is trembling.'], options: [again('hoops', 'Shoot eight more'), bye] }
        : {
          lines: [
            'Court 1 free throws! Eight north-facing shots—sink four and I buy rose milk.',
            'Line up the angle, hold to charge, release right near the sweet spot.',
          ],
          options: [game('hoops', 'hoops', 'Pass the ball'), later],
        }
    case 'laddu': {
      const night = hour() >= 18.5 || hour() < 5
      if (done('instincts')) return { lines: ['Sharp aim under the Clock Tower lights! Ready for another round?'], options: [again('ring', 'Six more rings'), bye] }
      return night
        ? {
          lines: [
            'Instincts Night ring toss is open! Six rings, land three to win the canteen coupon.',
            'Slide to aim, hold for power, release cleanly.',
          ],
          options: [game('instincts', 'ring', 'Give me six rings'), later],
        }
        : {
          lines: [
            'Prize rounds open after dark when the Clock Tower lanterns and fireflies glow.',
            'Want to practise now or jump straight to evening?',
          ],
          options: [
            game('instincts', 'ring', 'Practise now'),
            { label: 'Wait until evening', act: () => { skipTo(19, 'Clock Tower Night', 'Fireflies, acoustic vibes, lanterns glowing.'); if (notStarted('instincts')) startQuest('instincts') } },
            later,
          ],
        }
    }
    case 'sundal':
      return done('rally')
        ? { lines: ['Ready for another twelve-shot rally in the stadium?'], options: [again('rally', 'One more rally'), bye] }
        : {
          lines: [
            'Indoor Stadium table tennis—undefeated since Invente week!',
            'Keep twelve straight shots alive. Swing when the ball crosses your line.',
          ],
          options: [game('rally', 'rally', 'Serve'), later],
        }
    case 'adhirasam':
      if (hour() >= 17 || hour() < 6) return { lines: ['Golden hour hits the Clock Tower differently every time you come back.'], options: [bye] }
      return { lines: ['Stay till 5:30 PM—and stick around after 9 PM for the fireflies and guitar circle!'], options: [bye] }
    case 'pongal':
      if (notStarted('breakfast')) return {
        lines: [
          'Missed the tiffin bell again. My alarm clock is clearly not an engineering student.',
          'Grab a plate at Main Canteen for me?',
        ],
        options: [start('breakfast', 'I am on it'), later],
      }
      if (done('breakfast')) return { lines: ['Did you order masala dosa? I felt the crispiness from here.'], options: [bye] }
      return { lines: ['Egg Puff and Samosa are at Main Canteen, right beside the Sports Complex.'], options: [bye] }
    case 'mysorepak': {
      if (isStep('chai', 'hear')) return tellOrder()
      if (isStep('chai', 'order')) return { lines: [`One last reminder: ${save.order ? orderText(save.order) : 'two filter coffees'}.`], options: [{ label: 'Got it now', strong: true }] }
      if (isStep('chai', 'bring')) return (useSession.getState().cooling ?? 0) > 0
        ? { lines: ['Still steaming! Definitely heard you sprinting past Alumni Avenue.'], options: [{ label: 'Worth every step', strong: true }] }
        : { lines: ['A bit lukewarm, like Monday 8 AM lectures—but the order is spotless!'], options: [{ label: 'Faster next time', strong: true }] }
      if (notStarted('chai')) return {
        lines: ['Bro, last over—need 12 off 6! Also craving filter coffee from Ashwins Store. Help me out?'],
        options: [{ label: 'Tell me the order', strong: true, act: () => orderNow(() => startQuest('chai')) }, later],
      }
      return { lines: ['Best coffee runner on campus. Ready for round two?'], options: [{ label: 'Take another order', act: () => orderNow(() => replay('chai')) }, bye] }
    }
    case 'paniyaram':
      return done('failures')
        ? { lines: ['Crushed the quiz! Want five fresh questions from the bank?'], options: [again('quiz', 'New five questions'), bye] }
        : {
          lines: [
            'Ready for the SSN Campus Trivia Quiz? Ten questions on OMR, Chennai, and engineering.',
            'Score four out of five to pass!',
          ],
          options: [game('failures', 'quiz', 'Start the quiz'), { label: 'Maybe later' }],
        }
    case 'kozhukattai':
      return done('jali')
        ? { lines: ['Crisp pattern! Want to scramble another crest panel?'], options: [again('jali', 'Try another panel'), bye] }
        : {
          lines: [
            'I am restoring an SSN crest tile panel and every square spun sideways.',
            'Help me rotate them until all carved borders connect?',
          ],
          options: [game('jali', 'jali', 'Let me try'), later],
        }
    case 'halwa':
      return notStarted('walk')
        ? {
          lines: [
            'Every lap on the real Campus Dash loop is 619.8 metres. Aiming for 100 km across campus walks!',
            'No scooters, no fast travel—just footsteps. Want in?',
          ],
          options: [start('walk', 'Count me in'), later],
        }
        : { lines: [`${(save.metres / 1000).toFixed(2)} km logged so far. Every step counts.`], options: [bye] }
  }
}
