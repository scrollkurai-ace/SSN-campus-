import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import Game from './Game'
import { Overlay } from './Overlay'

/** Preview only: the game and its overlay together, since the preview page mounts canvas modules alone. */
export default function WithOverlay() {
  const canvas = useThree((s) => s.gl.domElement)
  useEffect(() => {
    const stage = canvas.closest('.stage'), host = document.createElement('div')
    stage?.append(host)
    const root = createRoot(host), dev = stage?.querySelector<HTMLElement>('.dev')
    root.render(<Overlay />)
    if (dev) dev.style.display = 'none'
    return () => { if (dev) dev.style.display = ''; queueMicrotask(() => { root.unmount(); host.remove() }) }
  }, [canvas])
  return <Game />
}
