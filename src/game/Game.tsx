import { Later } from '../world/Later'
import { Cameras } from './scene/Cameras'
import { ClockTowerNight } from './scene/ClockTowerNight'
import { CoffeeBoards } from './scene/CoffeeBoards'
import { CricketStadium } from './scene/CricketStadium'
import { Crowd } from './crowd/Crowd'
import { EveningCricket } from './scene/EveningCricket'
import { Fest } from './scene/Fest'
import { Finds } from './scene/Finds'
import { FootballStadium } from './scene/FootballStadium'
import { GateSecurity } from './scene/GateSecurity'
import { Gigs } from './scene/Gigs'
import { HostelMess } from './scene/HostelMess'
import { SnacksStore } from './scene/SnacksStore'
import { OatLiveBand } from './scene/OatLiveBand'
import { OutdoorCourts } from './scene/OutdoorCourts'
import { Runtime } from './scene/Runtime'
import { SetPieces } from './scene/SetPieces'
import { SportsCorridor } from './scene/SportsCorridor'
import { StoneBenches } from './scene/StoneBenches'
import { Throws } from './scene/Throws'

/** Everything the game adds inside the canvas. Pair it with `Overlay` from './Overlay'. */
export default function Game() {
  return (
    <>
      <Runtime />
      <Cameras />
      <Later><Crowd /></Later>
      <Fest />
      <Later><Finds /></Later>
      <Later><SetPieces /></Later>
      <Later><GateSecurity /></Later>
      <Later><StoneBenches /></Later>
      <Later><HostelMess /></Later>
      <Later><SnacksStore /></Later>
      <Later><CoffeeBoards /></Later>
      <Later><OatLiveBand /></Later>
      <Later><SportsCorridor /></Later>
      <Later><OutdoorCourts /></Later>
      <Later><CricketStadium /></Later>
      <Later><FootballStadium /></Later>
      <Later><EveningCricket /></Later>
      <Later><ClockTowerNight /></Later>
      <Later><Gigs /></Later>
      <Throws />
    </>
  )
}
