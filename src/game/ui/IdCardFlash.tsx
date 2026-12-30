import { useEffect, useState } from 'react'
import { useGame } from '../../state/store'
import { useSession } from '../session'

/**
 * Nostalgic SSN Student ID Card flash overlay shown for 1.5 s whenever the Main Gate
 * watchman verifies the player's ID card (`idCardFlash` increments).
 * Non-blocking (`pointerEvents: 'none'`) so movement continues seamlessly.
 */
export function IdCardFlash() {
  const flash = useSession((s) => s.idCardFlash)
  const avatar = useGame((s) => s.avatar)
  const [phase, setPhase] = useState<'hidden' | 'in' | 'out'>('hidden')

  useEffect(() => {
    if (flash <= 0) return
    setPhase('in')
    const fade = setTimeout(() => setPhase('out'), 1200)
    const hide = setTimeout(() => setPhase('hidden'), 1500)
    return () => {
      clearTimeout(fade)
      clearTimeout(hide)
    }
  }, [flash])

  if (phase === 'hidden') return null

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-0 top-14 z-40 flex justify-center px-4"
      style={{
        pointerEvents: 'none',
        opacity: phase === 'in' ? 1 : 0,
        transform: phase === 'in' ? 'translateY(0) scale(1)' : 'translateY(-10px) scale(0.96)',
        transition: 'opacity 260ms ease, transform 260ms ease',
      }}
    >
      <div
        className="w-[330px] overflow-hidden rounded-xl border-2 border-[#d99b26] bg-[#faf7f0] text-[#111c33] shadow-2xl"
        style={{ boxShadow: '0 18px 42px rgba(7, 40, 99, 0.35)' }}
      >
        {/* Royal blue header */}
        <div className="bg-[#0b3d91] px-4 py-2.5 text-center text-white">
          <div className="text-[11px] font-extrabold tracking-[0.14em]">SSN COLLEGE OF ENGINEERING</div>
          <div className="text-[9px] font-medium tracking-[0.08em] text-[#dce8ff]">Kalavakkam · OMR · Chennai – 603 110</div>
        </div>
        <div className="h-1.5 bg-[#d99b26]" />

        {/* Body */}
        <div className="relative flex items-center gap-3.5 px-4 py-3.5">
          {/* Live SVG portrait matching player avatar colors */}
          <div className="h-[74px] w-[62px] shrink-0 overflow-hidden rounded-md border border-[#0b3d91]/30 bg-[#e6eefb]">
            <svg viewBox="0 0 64 76" className="h-full w-full" aria-hidden="true">
              <rect width="64" height="76" fill="#dce8fb" />
              {/* Shoulders / top */}
              <path d="M8 76 C8 54 18 47 32 47 C46 47 56 54 56 76 Z" fill={avatar.top} />
              {/* Neck */}
              <rect x="26" y="40" width="12" height="10" rx="4" fill={avatar.skin} />
              {/* Hair back */}
              <ellipse cx="32" cy="24" rx="15" ry="15" fill={avatar.hair} />
              {/* Face */}
              <ellipse cx="32" cy="29" rx="13" ry="14" fill={avatar.skin} />
              {/* Hair fringe */}
              <path d="M18 25 C19 11 45 11 46 25 C41 18 23 18 18 25 Z" fill={avatar.hair} />
              {/* Eyes & smile */}
              <circle cx="27" cy="28" r="1.8" fill="#182030" />
              <circle cx="37" cy="28" r="1.8" fill="#182030" />
              <path d="M27 35 Q32 39 37 35" fill="none" stroke="#3c2418" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>

          <div className="min-w-0 flex-1 text-left">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0b3d91]">Student / Alumni Card</div>
            <div className="mt-0.5 text-sm font-extrabold leading-tight text-[#072863]">SSN Campus Visitor</div>
            <div className="mt-1 space-y-0.5 text-[10px] text-[#3a4a68]">
              <div>Dept: <span className="font-semibold text-[#111c33]">Engineering · OMR</span></div>
              <div>Gate: <span className="font-semibold text-[#111c33]">Main Security Post</span></div>
              <div>Validity: <span className="font-semibold text-[#111c33]">Forever an SSNite</span></div>
            </div>
          </div>

          {/* Tilted green verification stamp */}
          <div
            className="pointer-events-none absolute right-3 top-2.5 rounded border-2 border-[#167a3f] bg-[#e9fbed]/90 px-2 py-0.5 text-center"
            style={{ transform: 'rotate(-10deg)' }}
          >
            <div className="text-[8px] font-black tracking-[0.12em] text-[#146c37]">VERIFIED</div>
            <div className="text-[7px] font-bold tracking-[0.08em] text-[#146c37]">ALUMNI PASS</div>
          </div>
        </div>
      </div>
    </div>
  )
}
