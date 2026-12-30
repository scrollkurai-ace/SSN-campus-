import { useEffect, useRef } from 'react'
import { NAME_TAG_MAX, nameTags } from '../crowd/nameTags'

/** Minimal floating sweet/snack name pills rendered only within ~9.5 m (zero React state churn). */
export function NpcTags() {
  const refs = useRef<(HTMLDivElement | null)[]>([])
  useEffect(() => {
    let raf = 0
    const tick = () => {
      for (let i = 0; i < NAME_TAG_MAX; i++) {
        const el = refs.current[i]
        const tag = nameTags[i]
        if (!el) continue
        if (tag.alpha <= 0.02 || !tag.name) {
          el.style.opacity = '0'
          el.style.transform = 'translate3d(-999px,-999px,0)'
        } else {
          if (el.textContent !== tag.name) el.textContent = tag.name
          el.dataset.named = tag.named ? '1' : '0'
          el.style.opacity = tag.alpha.toFixed(2)
          el.style.transform = `translate3d(${(tag.x * 100).toFixed(2)}vw, ${(tag.y * 100).toFixed(2)}vh, 0) translate(-50%, -100%)`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="ssn-nametags" aria-hidden="true">
      {Array.from({ length: NAME_TAG_MAX }, (_, i) => (
        <div
          key={i}
          ref={(el) => { refs.current[i] = el }}
          className="ssn-nametag"
          style={{ opacity: 0, transform: 'translate3d(-999px,-999px,0)' }}
        />
      ))}
    </div>
  )
}
