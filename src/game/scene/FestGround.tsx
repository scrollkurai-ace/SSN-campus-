import { useEffect } from 'react'
import { playerPose, teleport } from '../../player'
import InstinctsFest, { STAGE } from '../../world/site/InstinctsFest'

/** Steps any visitor standing inside the Instincts stage footprint cleanly out onto the OAT lawn. */
export default function FestGround() {
  useEffect(() => {
    const { x, y, z } = playerPose.position, [sx, , sz] = STAGE.p
    if (playerPose.ready && y < 0.9 && Math.abs(x - sx) < 11 && Math.abs(z - sz) < 6) teleport([sx, 0, sz + 8], STAGE.ry)
  }, [])
  return <InstinctsFest />
}
