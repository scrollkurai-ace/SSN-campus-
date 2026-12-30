import { useState, type ReactNode } from 'react'
import { OUTINGS, explore, linkTo, surprise } from '../explore'
import { useSave } from '../save'
import { show, toast } from '../session'
import { Panel } from './parts'

/** Bespoke nostalgic inline SVG poster illustrations — zero external URLs or broken images. */
const POSTERS: Record<string, () => ReactNode> = {
  fountain: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-fnt-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b8d0e4" /><stop offset="0.6" stopColor="#e8eef3" /><stop offset="1" stopColor="#f4f1ea" /></linearGradient>
        <linearGradient id="p-fnt-veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="0.55" stopColor="#e0f4fc" stopOpacity="0.65" /><stop offset="1" stopColor="#8ed4f0" stopOpacity="0.35" /></linearGradient>
        <radialGradient id="p-fnt-pool" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#5ec5ef" /><stop offset="0.65" stopColor="#1c92d2" /><stop offset="1" stopColor="#0e6da8" /></radialGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-fnt-sky)" />
      {/* Distant campus hedge & greenery behind archway */}
      <path d="M0 120h320v80H0Z" fill="#2f5e2c" />
      <path d="M0 132h320v68H0Z" fill="#b7babd" />
      <path d="M0 140h320v60H0Z" fill="#467a34" />
      {/* Cream stacked-stone ashlar pillars + dark wrought-iron lanterns */}
      {[18, 76, 224, 282].map((px) => (
        <g key={px}>
          <rect x={px} y="76" width="20" height="68" fill="#dfd5c3" stroke="#9d917e" strokeWidth="1" />
          {[88, 100, 112, 124, 136].map((ly) => <line key={ly} x1={px} y1={ly} x2={px + 20} y2={ly} stroke="#9d917e" strokeWidth="0.9" />)}
          {/* Twisted brown woody vines */}
          <path d={`M${px + 3} 144q14-20 4-38t8-30`} fill="none" stroke="#6b442a" strokeWidth="2.8" strokeLinecap="round" />
          {/* Dark wrought-iron lantern */}
          <rect x={px + 7} y="92" width="6" height="9" rx="1" fill="#20252b" />
          <rect x={px + 8.5} y="94" width="3" height="5" fill="#f6c453" opacity="0.9" />
        </g>
      ))}
      {/* Dark teal wooden pergola trellis */}
      <rect x="6" y="64" width="308" height="12" fill="#14695d" stroke="#0c423a" strokeWidth="1.5" />
      <rect x="94" y="54" width="132" height="14" fill="#0e4f46" />
      {[20, 44, 68, 92, 116, 140, 164, 188, 212, 236, 260, 284].map((rx) => (
        <rect key={rx} x={rx} y="62" width="6" height="16" fill="#0c423a" opacity="0.7" />
      ))}
      {/* Billowing 360-degree magenta & royal-purple bougainvillea canopy */}
      {[
        [18, 46, 32, '#5a165b'], [56, 52, 28, '#1f4a28'], [96, 46, 30, '#7e1f7b'], [128, 34, 34, '#d11d7c'],
        [160, 28, 38, '#e83e91'], [194, 34, 34, '#d11d7c'], [226, 46, 30, '#7e1f7b'], [264, 52, 28, '#1f4a28'], [302, 46, 32, '#5a165b'],
        [40, 38, 24, '#d11d7c'], [84, 54, 22, '#e83e91'], [142, 44, 26, '#7e1f7b'], [178, 42, 26, '#d11d7c'],
        [236, 54, 22, '#e83e91'], [280, 38, 24, '#d11d7c'],
      ].map(([cx, cy, r, fill], i) => <circle key={i} cx={cx as number} cy={cy as number} r={r as number} fill={fill as string} />)}
      {/* Low green hedges flanking grey radial paver ring */}
      <path d="M0 154q56-16 96-4v48H0ZM320 154q-56-16-96-4v48h96Z" fill="#2e6b2a" />
      <path d="M0 164q44-12 82-2v36H0ZM320 164q-44-12-82-2v36h82Z" fill="#4f9436" />
      {/* Grey radial stone paver apron */}
      <ellipse cx="160" cy="176" rx="124" ry="24" fill="#c7cbd0" stroke="#9aa0a6" strokeWidth="1" />
      {/* Low circular grey stone basin & bright turquoise tiled pool */}
      <ellipse cx="160" cy="168" rx="94" ry="18" fill="#9ea5ac" />
      <ellipse cx="160" cy="158" rx="94" ry="16" fill="#d8dde2" stroke="#858c94" strokeWidth="1.5" />
      <ellipse cx="160" cy="158" rx="84" ry="13" fill="url(#p-fnt-pool)" />
      {/* Fluted grey stone pedestal column & wide saucer bowl */}
      <path d="M150 156l3-54h14l3 54Z" fill="#7c848c" stroke="#4f565d" strokeWidth="1" />
      <line x1="156" y1="104" x2="155" y2="155" stroke="#a6aeb6" strokeWidth="1.2" />
      <line x1="164" y1="104" x2="165" y2="155" stroke="#5a6168" strokeWidth="1.2" />
      <ellipse cx="160" cy="100" rx="34" ry="7" fill="#5e6770" stroke="#3c434a" strokeWidth="1" />
      {/* Carved stone sphere/globe finial with bands */}
      <circle cx="160" cy="84" r="11" fill="#8b9299" stroke="#4a5157" strokeWidth="1.2" />
      <ellipse cx="160" cy="84" rx="10.5" ry="3.2" fill="none" stroke="#4a5157" strokeWidth="0.9" />
      <ellipse cx="160" cy="84" rx="3.8" ry="10.5" fill="none" stroke="#4a5157" strokeWidth="0.9" />
      {/* 360-degree cascading translucent umbrella/bell water sheet */}
      <path d="M126 98Q114 128 110 157h100q-4-29-16-59Z" fill="url(#p-fnt-veil)" />
      <path d="M132 100q-8 26-10 56M146 101q-4 26-4 55M160 102v55M174 101q4 26 4 55M188 100q8 26 10 56" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.65" />
      {/* White splash & mist ring */}
      <ellipse cx="160" cy="157" rx="54" ry="6.5" fill="none" stroke="#ffffff" strokeWidth="2.8" opacity="0.88" />
    </svg>
  ),
  'clock-tower': () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-ct-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8ca5ba" /><stop offset="0.52" stopColor="#d9c6b4" /><stop offset="1" stopColor="#f5e6cf" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-ct-sky)" />
      {/* Lush distant canopy & white campus block silhouettes */}
      <rect x="34" y="102" width="84" height="28" rx="2" fill="#eceef0" />
      <rect x="130" y="96" width="60" height="32" rx="2" fill="#e5e8ec" />
      <path d="M0 132q38-28 76-4t84 0 88-6 72 10v68H0Z" fill="#3a6332" />
      {/* Outer salmon-terracotta apron & concentric white amphitheatre steps */}
      <ellipse cx="160" cy="176" rx="134" ry="30" fill="#d39a91" />
      <ellipse cx="160" cy="172" rx="108" ry="24" fill="#e3e4e2" stroke="#9ca2a8" strokeWidth="1.5" />
      <ellipse cx="160" cy="168" rx="92" ry="20" fill="#d7dad8" stroke="#9ca2a8" strokeWidth="1.2" />
      <ellipse cx="160" cy="164" rx="76" ry="16" fill="#e3e4e2" stroke="#9ca2a8" strokeWidth="1.2" />
      <ellipse cx="160" cy="160" rx="58" ry="12" fill="#e9eae8" />
      {/* Curved green stepped planters flanking open stepped approaches */}
      <path d="M68 164q18-16 42-16v7q-19 2-36 14Z" fill="#4f7439" />
      <path d="M252 164q-18-16-42-16v7q19 2 36 14Z" fill="#4f7439" />
      {/* Recessed dark base pool */}
      <ellipse cx="160" cy="158" rx="34" ry="8" fill="#232c36" />
      {/* Modern concrete monolith shaft + vertical slit + sweeping curved buttresses */}
      <path d="M126 158Q146 150 148 118h24q2 32 22 40Z" fill="#9ca3a9" />
      <path d="M122 158Q142 146 148 110l3 2q-4 34-18 46Z" fill="#3a4148" />
      <path d="M198 158Q178 146 172 110l-3 2q4 34 18 46Z" fill="#3a4148" />
      <rect x="148" y="28" width="24" height="128" fill="#bfc4c8" stroke="#6d747b" strokeWidth="1" />
      <rect x="157" y="28" width="6" height="126" fill="#20262c" />
      {/* Flat crown & minimalist dark top clock dial */}
      <rect x="146" y="24" width="28" height="5" fill="#9ca3a9" />
      <rect x="150" y="34" width="20" height="20" rx="1" fill="#252b31" />
      <circle cx="160" cy="44" r="7" fill="none" stroke="#f0f2f4" strokeWidth="1.2" />
      <path d="M160 44l-3.2-2.2M160 44l4-2.8" stroke="#f8f9fa" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  ),
  canteen: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#f4f1ea" />
      <path d="M0 0h320v92H0Z" fill="#0b3d91" />
      <path d="M0 84h320v12H0Z" fill="#d99b26" />
      <rect x="30" y="24" width="260" height="44" rx="4" fill="#072863" stroke="#d99b26" strokeWidth="2" />
      <rect x="52" y="39" width="216" height="14" rx="3" fill="#ffffff" opacity="0.2" />
      {/* Counter & steaming filter coffee + puff */}
      <rect x="0" y="138" width="320" height="62" fill="#ebe5d8" />
      <rect x="26" y="150" width="268" height="50" fill="#a5523f" />
      <rect x="18" y="142" width="284" height="12" rx="2" fill="#f4f1ea" stroke="#072863" strokeWidth="1.5" />
      {/* Filter coffee dabarah tumbler */}
      <path d="M102 142l4-34h26l4 34Z" fill="#d99b26" stroke="#7d5106" strokeWidth="2" />
      <ellipse cx="119" cy="142" rx="24" ry="7" fill="#c98e1c" stroke="#7d5106" strokeWidth="1.5" />
      <path d="M112 96q-6-10 2-18M124 94q-6-10 2-18" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      {/* Crispy bakery puffs on plate */}
      <ellipse cx="212" cy="142" rx="44" ry="9" fill="#ffffff" stroke="#0b3d91" strokeWidth="2" />
      <path d="M180 138l18-24 22 24Z" fill="#d99b26" stroke="#8c580e" strokeWidth="1.5" />
      <path d="M206 138l18-22 22 22Z" fill="#c77d24" stroke="#7a460b" strokeWidth="1.5" />
    </svg>
  ),
  library: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#072863" />
      <rect x="18" y="20" width="284" height="160" fill="#133d82" stroke="#d99b26" strokeWidth="3" />
      {/* Bookshelves */}
      {[36, 174].map((sx) => (
        <g key={sx}>
          <rect x={sx} y="38" width="110" height="122" fill="#3a271c" />
          {[46, 74, 102, 130].map((sy, r) => (
            <g key={sy}>
              <rect x={sx + 4} y={sy + 20} width="102" height="4" fill="#d99b26" />
              {[0, 1, 2, 3, 4, 5, 6].map((b) => (
                <rect key={b} x={sx + 8 + b * 14} y={sy + ((b + r) % 3) * 2} width="11" height={20 - ((b + r) % 3) * 2} rx="1" fill={['#0b3d91', '#d99b26', '#a5523f', '#f4f1ea', '#1a5cc8', '#3e7b5c', '#c78c3a'][(b + r * 2) % 7]} />
              ))}
            </g>
          ))}
        </g>
      ))}
      {/* Glowing reading lamp & open book */}
      <circle cx="160" cy="86" r="28" fill="#f6d27a" opacity="0.28" />
      <path d="M150 96h20l-6-16h-8Z" fill="#d99b26" />
      <path d="M160 96v54" stroke="#d99b26" strokeWidth="3" />
      <path d="M126 154q17-8 34 0 17-8 34 0v14q-17-8-34 0-17-8-34 0Z" fill="#f4f1ea" stroke="#072863" strokeWidth="2" />
    </svg>
  ),
  alumni: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-al-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a5cc8" /><stop offset="1" stopColor="#f4f1ea" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-al-sky)" />
      {/* Tree-lined avenue perspective */}
      <path d="M0 130h320v70H0Z" fill="#3a6b48" />
      <path d="M132 104h56l106 96H36Z" fill="#ebe5d8" stroke="#0b3d91" strokeWidth="2" />
      <path d="M160 104v96" stroke="#d99b26" strokeWidth="3" strokeDasharray="8 8" />
      {/* Arching canopy trees */}
      {[34, 86, 234, 286].map((tx, i) => (
        <g key={tx}>
          <rect x={tx - 5} y={84 + (i % 2) * 10} width="10" height="72" fill="#4f3524" />
          <circle cx={tx} cy={74 + (i % 2) * 8} r={34} fill={i % 2 ? '#235133' : '#2f6c43'} />
        </g>
      ))}
      {/* Batch plaques flanking the walkway */}
      <rect x="64" y="138" width="34" height="32" rx="3" fill="#0b3d91" stroke="#d99b26" strokeWidth="3" />
      <rect x="222" y="138" width="34" height="32" rx="3" fill="#0b3d91" stroke="#d99b26" strokeWidth="3" />
      <rect x="72" y="148" width="18" height="4" rx="1" fill="#f4f1ea" />
      <rect x="230" y="148" width="18" height="4" rx="1" fill="#f4f1ea" />
    </svg>
  ),
  instincts: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#061633" />
      {/* Concert spotlights */}
      <polygon points="48,18 148,162 84,162" fill="#d99b26" opacity="0.28" />
      <polygon points="160,12 204,162 116,162" fill="#1a5cc8" opacity="0.42" />
      <polygon points="272,18 236,162 172,162" fill="#d99b26" opacity="0.28" />
      {/* Truss & stage LED screen */}
      <rect x="34" y="18" width="252" height="10" fill="#2c3e5a" stroke="#d99b26" strokeWidth="1.5" />
      <rect x="38" y="28" width="8" height="122" fill="#2c3e5a" />
      <rect x="274" y="28" width="8" height="122" fill="#2c3e5a" />
      <rect x="76" y="54" width="168" height="74" rx="4" fill="#0b3d91" stroke="#d99b26" strokeWidth="3" />
      <circle cx="160" cy="91" r="24" fill="#d99b26" opacity="0.88" />
      <path d="M120 112l24-28 20 18 22-30 22 40Z" fill="#072863" />
      <rect x="20" y="144" width="280" height="18" fill="#1a2c4a" />
      {/* Silhouetted crowd */}
      {[26, 48, 70, 92, 114, 136, 158, 180, 202, 224, 246, 268, 290].map((cx, i) => (
        <g key={cx} fill="#030b1a">
          <circle cx={cx} cy={176 + (i % 3) * 4} r="10" />
          <path d={`M${cx - 12} 200v-18a12 12 0 0 1 24 0v18Z`} />
        </g>
      ))}
    </svg>
  ),
  invente: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#0b3d91" />
      {/* Blueprint grid */}
      {[40, 80, 120, 160, 200, 240, 280].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="200" stroke="#ffffff" strokeOpacity="0.1" />)}
      {[40, 80, 120, 160].map((y) => <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#ffffff" strokeOpacity="0.1" />)}
      {/* Tech expo booths */}
      <path d="M0 154h320v46H0Z" fill="#ebe5d8" />
      {[32, 120, 208].map((bx, i) => (
        <g key={bx}>
          <rect x={bx} y="82" width="80" height="72" fill="#f4f1ea" stroke="#072863" strokeWidth="2" />
          <path d={`M${bx - 8} 82l12-22h64l12 22Z`} fill={['#d99b26', '#1a5cc8', '#a5523f'][i]} />
          <rect x={bx + 14} y="98" width="52" height="26" rx="3" fill="#072863" />
          <circle cx={bx + 40} cy="111" r="7" fill="#d99b26" />
        </g>
      ))}
      <circle cx="160" cy="30" r="14" fill="none" stroke="#d99b26" strokeWidth="3" strokeDasharray="6 4" />
    </svg>
  ),
  cricket: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-cr-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a5cc8" /><stop offset="1" stopColor="#cbe0f5" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-cr-sky)" />
      {/* Stadium floodlights */}
      {[42, 278].map((lx) => (
        <g key={lx}>
          <rect x={lx - 3} y="24" width="6" height="86" fill="#ebe5d8" stroke="#072863" strokeWidth="1" />
          <rect x={lx - 18} y="16" width="36" height="14" rx="2" fill="#0b3d91" stroke="#d99b26" strokeWidth="2" />
          <circle cx={lx - 8} cy="23" r="3" fill="#fff3c4" />
          <circle cx={lx + 8} cy="23" r="3" fill="#fff3c4" />
        </g>
      ))}
      {/* Lush oval outfield + turf pitch */}
      <path d="M0 98h320v102H0Z" fill="#2e7346" />
      <ellipse cx="160" cy="148" rx="140" ry="44" fill="#3a8b55" stroke="#f4f1ea" strokeWidth="3" />
      <path d="M138 118h44l24 66H114Z" fill="#d9c398" stroke="#f4f1ea" strokeWidth="2" />
      {/* Wooden stumps */}
      <path d="M150 154v-24M160 154v-24M170 154v-24M148 130h24" stroke="#d99b26" strokeWidth="3" strokeLinecap="round" />
      {/* Red cricket ball */}
      <circle cx="204" cy="126" r="8" fill="#a5523f" stroke="#f4f1ea" strokeWidth="1.5" />
    </svg>
  ),
  hostel: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#072863" />
      <circle cx="264" cy="40" r="20" fill="#f4f1ea" />
      <circle cx="256" cy="36" r="18" fill="#072863" />
      {[34, 72, 118, 194, 226, 294].map((x, i) => <circle key={x} cx={x} cy={22 + (i % 3) * 14} r={i % 2 ? 1.8 : 2.6} fill="#f6e0a8" />)}
      {/* Hostel wing & glowing lit windows */}
      <rect x="28" y="68" width="264" height="132" fill="#ebe5d8" stroke="#0b3d91" strokeWidth="2" />
      <rect x="20" y="60" width="280" height="12" fill="#0b3d91" />
      {[88, 122, 156].map((wy, r) => (
        <g key={wy}>
          {[48, 92, 136, 180, 224].map((wx, c) => (
            <rect key={wx} x={wx} y={wy} width="26" height="20" rx="2" fill={(r + c) % 2 === 0 ? '#f6c453' : '#1b355c'} stroke="#072863" strokeWidth="1.5" />
          ))}
        </g>
      ))}
      <rect x="28" y="182" width="264" height="18" fill="#0b3d91" />
    </svg>
  ),
  ifound: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#f4f1ea" />
      <path d="M0 0h320v126H0Z" fill="#0b3d91" />
      {/* Glowing lightbulb + upward rocket/chart motif */}
      <circle cx="160" cy="74" r="46" fill="#d99b26" opacity="0.22" />
      <circle cx="160" cy="72" r="28" fill="#d99b26" />
      <rect x="148" y="96" width="24" height="18" rx="4" fill="#ebe5d8" stroke="#072863" strokeWidth="2" />
      <path d="M160 54l10 18h-20Z" fill="#072863" />
      {/* Rising glass workspace */}
      <rect x="44" y="138" width="232" height="62" fill="#ffffff" stroke="#0b3d91" strokeWidth="3" />
      <path d="M68 182l42-22 36 14 48-28 58 14" fill="none" stroke="#1a5cc8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="194" cy="146" r="5" fill="#d99b26" />
    </svg>
  ),
  basketball: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#1a5cc8" />
      <path d="M0 116h320v84H0Z" fill="#a5523f" />
      <path d="M40 132h240l26 68H14Z" fill="#0b3d91" stroke="#f4f1ea" strokeWidth="3" />
      <path d="M160 132v68" stroke="#f4f1ea" strokeWidth="2" />
      <ellipse cx="160" cy="166" rx="28" ry="12" fill="none" stroke="#d99b26" strokeWidth="3" />
      {/* Hoop & backboard */}
      <rect x="156" y="54" width="8" height="82" fill="#ebe5d8" stroke="#072863" strokeWidth="1.5" />
      <rect x="122" y="28" width="76" height="48" rx="3" fill="#ffffff" stroke="#0b3d91" strokeWidth="4" />
      <rect x="146" y="52" width="28" height="20" fill="none" stroke="#a5523f" strokeWidth="3" />
      <path d="M148 72h24M150 72l5 16h10l5-16" fill="none" stroke="#d99b26" strokeWidth="3" strokeLinejoin="round" />
      {/* Basketball */}
      <circle cx="228" cy="70" r="17" fill="#d97226" stroke="#121c2e" strokeWidth="2" />
      <path d="M211 70h34M228 53v34" stroke="#121c2e" strokeWidth="1.5" fill="none" />
    </svg>
  ),
  corridor: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#ebe5d8" />
      {/* Academic corridor perspective */}
      <polygon points="0,0 112,62 112,138 0,200" fill="#f4f1ea" stroke="#0b3d91" strokeWidth="2" />
      <polygon points="320,0 208,62 208,138 320,200" fill="#f4f1ea" stroke="#0b3d91" strokeWidth="2" />
      <polygon points="0,200 112,138 208,138 320,200" fill="#d7d2c8" />
      <polygon points="0,0 112,62 208,62 320,0" fill="#0b3d91" />
      <rect x="112" y="62" width="96" height="76" fill="#1a5cc8" />
      {/* Gold sunbeams across the floor */}
      <polygon points="44,186 112,146 138,146 92,200" fill="#f6d27a" opacity="0.5" />
      <polygon points="24,20 72,44 72,148 24,174" fill="#d99b26" opacity="0.88" />
      <polygon points="248,44 296,20 296,174 248,148" fill="#0b3d91" opacity="0.85" />
      <rect x="136" y="76" width="48" height="46" rx="24" fill="#f4f1ea" />
    </svg>
  ),
  auditorium: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#072863" />
      {/* Grand stage curtains */}
      <path d="M0 0h70q18 82-22 146H0ZM320 0h-70q-18 82 22 146h48Z" fill="#8c2d38" />
      <path d="M0 0h320v24Q240 44 160 22Q80 44 0 24Z" fill="#a5523f" stroke="#d99b26" strokeWidth="2" />
      {/* Stage floor & farewell spotlight */}
      <polygon points="160,12 228,148 92,148" fill="#f6d27a" opacity="0.24" />
      <rect x="34" y="136" width="252" height="16" fill="#d99b26" />
      {/* Podium */}
      <rect x="148" y="106" width="24" height="30" rx="2" fill="#f4f1ea" stroke="#072863" strokeWidth="2" />
      {/* Raked seating rows */}
      <path d="M0 152h320v48H0Z" fill="#0c1f42" />
      {[166, 184].map((ry) => (
        <g key={ry}>
          {[28, 68, 108, 148, 188, 228, 268].map((rx) => (
            <rect key={rx} x={rx} y={ry} width="26" height="12" rx="3" fill="#0b3d91" stroke="#d99b26" strokeWidth="1" />
          ))}
        </g>
      ))}
    </svg>
  ),
  'mech-cricket': () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-mc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#072863" /><stop offset="0.52" stopColor="#a5523f" /><stop offset="0.88" stopColor="#ebb14d" /><stop offset="1" stopColor="#f6dfa8" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-mc-sky)" />
      <circle cx="232" cy="98" r="34" fill="#fff0c2" opacity="0.88" />
      {/* Mech block silhouette on the edge */}
      <rect x="0" y="96" width="84" height="58" fill="#1b2d47" />
      <rect x="12" y="108" width="16" height="12" fill="#f6c453" opacity="0.7" />
      <rect x="36" y="108" width="16" height="12" fill="#f6c453" opacity="0.5" />
      <rect x="60" y="108" width="16" height="12" fill="#f6c453" opacity="0.7" />
      {/* Open dirt/grass evening ground */}
      <path d="M0 144h320v56H0Z" fill="#5e6b3d" />
      <path d="M88 144h144l36 56H52Z" fill="#c9a574" />
      {/* Wooden stumps */}
      <path d="M114 166v-26M122 166v-26M130 166v-26M112 140h20" stroke="#f4f1ea" strokeWidth="2.5" strokeLinecap="round" />
      {/* Batsman swinging for a six */}
      <g fill="#072863">
        <circle cx="158" cy="118" r="8" />
        <path d="M150 128h16l4 28h-6l-4-16-4 16h-6Z" />
        <path d="M164 134l28-18 4 5-28 18Z" fill="#d99b26" />
      </g>
      {/* Lofted sixer tennis-ball arc */}
      <path d="M192 114Q232 22 292 48" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 6" opacity="0.88" />
      <circle cx="292" cy="48" r="7" fill="#d9e04f" stroke="#072863" strokeWidth="1.5" />
    </svg>
  ),
  snu: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-snu-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f4e5c" /><stop offset="0.65" stopColor="#268791" /><stop offset="1" stopColor="#d9ecef" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-snu-sky)" />
      {/* Modern SNU Chennai academic glass wing */}
      <path d="M0 156h320v44H0Z" fill="#3a6b48" />
      <path d="M24 156h272v26H24Z" fill="#ebe5d8" />
      <rect x="34" y="64" width="252" height="92" rx="3" fill="#f4f1ea" stroke="#0f4e5c" strokeWidth="3" />
      <rect x="26" y="54" width="268" height="14" rx="2" fill="#0f4e5c" />
      <rect x="52" y="80" width="94" height="58" fill="#187a82" stroke="#d99b26" strokeWidth="2" />
      <rect x="174" y="80" width="94" height="58" fill="#187a82" stroke="#d99b26" strokeWidth="2" />
      {/* Glass mullions */}
      {[76, 100, 124, 198, 222, 246].map((mx) => <line key={mx} x1={mx} y1="80" x2={mx} y2="138" stroke="#f4f1ea" strokeWidth="1.8" opacity="0.7" />)}
      <line x1="52" y1="109" x2="146" y2="109" stroke="#f4f1ea" strokeWidth="1.8" opacity="0.7" />
      <line x1="174" y1="109" x2="268" y2="109" stroke="#f4f1ea" strokeWidth="1.8" opacity="0.7" />
      {/* Central plaza arch & gold emblem */}
      <rect x="148" y="102" width="24" height="54" fill="#0b3d91" />
      <circle cx="160" cy="36" r="14" fill="#d99b26" stroke="#f4f1ea" strokeWidth="2" />
    </svg>
  ),
  ashwins: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#ebe5d8" />
      <rect x="0" y="0" width="320" height="72" fill="#0b3d91" />
      <path d="M22 72h276l-18 26H40Z" fill="#d99b26" stroke="#072863" strokeWidth="2" />
      <rect x="44" y="98" width="232" height="102" fill="#f4f1ea" stroke="#0b3d91" strokeWidth="2.5" />
      <rect x="64" y="114" width="192" height="44" rx="3" fill="#133d82" stroke="#d99b26" strokeWidth="2" />
      <rect x="52" y="158" width="216" height="14" fill="#a5523f" />
      {/* Milkshake & snacks */}
      <rect x="108" y="128" width="18" height="30" rx="3" fill="#f4f1ea" stroke="#072863" strokeWidth="1.5" />
      <path d="M117 128l6-14" stroke="#d99b26" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="204" cy="154" rx="28" ry="6" fill="#ffffff" />
      <path d="M184 152l14-18 14 18Z" fill="#d99b26" />
      <circle cx="160" cy="36" r="18" fill="#d99b26" opacity="0.9" />
    </svg>
  ),
  lakefront: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-lk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#072863" /><stop offset="0.58" stopColor="#d98b4e" /><stop offset="1" stopColor="#f6d8a2" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-lk-sky)" />
      <circle cx="96" cy="96" r="28" fill="#fff0c2" opacity="0.9" />
      <path d="M0 112q64-16 128 0t192-4v14H0Z" fill="#2d5f47" />
      {/* Kalavakkam SW Lake reflecting the sunset */}
      <rect x="0" y="122" width="320" height="78" fill="#2b7da8" />
      <ellipse cx="96" cy="148" rx="44" ry="8" fill="#f6d27a" opacity="0.55" />
      <ellipse cx="96" cy="166" rx="68" ry="6" fill="#f6d27a" opacity="0.32" />
      {/* Physics & Chem Lab / Mini Aud silhouette on shoreline */}
      <rect x="218" y="84" width="84" height="40" fill="#ebe5d8" stroke="#072863" strokeWidth="2" />
      <rect x="214" y="78" width="92" height="8" fill="#0b3d91" />
    </svg>
  ),
  'mini-auditorium': () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#072863" />
      <path d="M0 144h320v56H0Z" fill="#2b7da8" />
      <rect x="44" y="54" width="232" height="92" rx="4" fill="#f4f1ea" stroke="#d99b26" strokeWidth="3" />
      <rect x="34" y="42" width="252" height="16" fill="#a5523f" />
      <rect x="112" y="80" width="96" height="66" rx="4" fill="#0b3d91" />
      <circle cx="160" cy="108" r="18" fill="#d99b26" opacity="0.88" />
    </svg>
  ),
  som: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#e8eef8" />
      <rect x="0" y="152" width="320" height="48" fill="#3a6b48" />
      <rect x="48" y="44" width="224" height="108" rx="4" fill="#0b3d91" stroke="#d99b26" strokeWidth="3" />
      {[72, 128, 184, 240].map((x) => <rect key={x} x={x - 16} y="66" width="32" height="66" rx="2" fill="#f4f1ea" opacity="0.9" />)}
      <rect x="36" y="34" width="248" height="14" fill="#d99b26" />
    </svg>
  ),
  sace: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#0b3d91" />
      <path d="M0 156h320v44H0Z" fill="#ebe5d8" />
      <rect x="52" y="54" width="216" height="102" rx="4" fill="#f4f1ea" stroke="#d99b26" strokeWidth="3" />
      <path d="M84 114l76-34 76 34-76 28Z" fill="#072863" />
      <path d="M236 114v28" stroke="#d99b26" strokeWidth="4" />
    </svg>
  ),
  chemical: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-ch-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#072863" /><stop offset="1" stopColor="#1b608a" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-ch-sky)" />
      {/* Subtle process-flow piping */}
      <path d="M28 148h64V52h32v96h72V38h34v110h62" fill="none" stroke="#d99b26" strokeWidth="4" strokeLinejoin="round" opacity="0.55" />
      {/* Distillation columns */}
      <rect x="52" y="44" width="28" height="114" rx="14" fill="#d9dee4" stroke="#072863" strokeWidth="2" />
      <rect x="190" y="30" width="32" height="128" rx="16" fill="#ebe5d8" stroke="#072863" strokeWidth="2" />
      {/* Lab counter */}
      <rect x="0" y="152" width="320" height="48" fill="#a5523f" />
      <rect x="0" y="148" width="320" height="8" fill="#f4f1ea" />
      {/* Conical & round-bottom flasks */}
      <path d="M116 148l14-40v-18h14v18l14 40Z" fill="#f4f1ea" stroke="#072863" strokeWidth="2" />
      <path d="M120 144l8-22h18l8 22Z" fill="#2d9fd1" opacity="0.9" />
      <circle cx="256" cy="128" r="20" fill="#f4f1ea" stroke="#072863" strokeWidth="2" />
      <path d="M238 132a19 19 0 0 0 36 0Z" fill="#d99b26" opacity="0.92" />
      <rect x="250" y="96" width="12" height="16" fill="#f4f1ea" stroke="#072863" strokeWidth="2" />
      {/* Rising vapor bubbles */}
      <circle cx="136" cy="78" r="4" fill="#8ee0ff" opacity="0.85" />
      <circle cx="144" cy="64" r="3" fill="#ffffff" opacity="0.8" />
    </svg>
  ),
  biomedical: () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#082442" />
      {/* Subtle lab grid */}
      {[40, 80, 120, 160, 200, 240, 280].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="200" stroke="#2c7da0" strokeOpacity="0.18" />)}
      {[40, 80, 120, 160].map((y) => <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#2c7da0" strokeOpacity="0.18" />)}
      {/* Stylized DNA double helix on left */}
      <path d="M62 24Q96 56 62 96T62 172" fill="none" stroke="#d99b26" strokeWidth="4" strokeLinecap="round" />
      <path d="M98 24Q64 56 98 96T98 172" fill="none" stroke="#4cc4d4" strokeWidth="4" strokeLinecap="round" />
      {[44, 68, 96, 124, 150].map((y) => <line key={y} x1="68" y1={y} x2="92" y2={y} stroke="#f4f1ea" strokeWidth="2.5" opacity="0.85" />)}
      {/* Glowing ECG monitor card on right */}
      <rect x="134" y="54" width="158" height="92" rx="8" fill="#0b3d91" stroke="#d99b26" strokeWidth="3" />
      <polyline points="148,104 176,104 186,88 196,120 210,68 224,132 236,96 246,104 278,104" fill="none" stroke="#6ee7b7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="272" cy="70" r="5" fill="#d99b26" />
    </svg>
  ),
  'alumni-tree': () => (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <linearGradient id="p-at-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#072863" /><stop offset="0.58" stopColor="#1b4d8f" /><stop offset="1" stopColor="#e8b878" /></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#p-at-sky)" />
      {/* Warm golden aura behind the tree */}
      <circle cx="160" cy="84" r="68" fill="#f6c453" opacity="0.2" />
      <path d="M0 152h320v48H0Z" fill="#2b5732" />
      {/* Circular stone seating bench around trunk */}
      <ellipse cx="160" cy="166" rx="74" ry="15" fill="#c7cbd0" stroke="#7d848c" strokeWidth="2" />
      <ellipse cx="160" cy="158" rx="64" ry="12" fill="#e5dfd3" stroke="#9aa0a6" strokeWidth="1.5" />
      {/* Trunk & sweeping branches */}
      <path d="M148 158q6-32 4-54h16q-2 22 4 54Z" fill="#5e3d28" />
      <path d="M154 114q-22-18-48-24M166 114q22-18 48-24" fill="none" stroke="#5e3d28" strokeWidth="6" strokeLinecap="round" />
      {/* Lush layered canopy */}
      {[
        [106, 86, 36, '#1f4f28'], [214, 86, 36, '#1f4f28'], [134, 62, 42, '#2d6e34'],
        [186, 62, 42, '#2d6e34'], [160, 52, 46, '#3b823f'],
      ].map(([cx, cy, r, fill], i) => <circle key={i} cx={cx as number} cy={cy as number} r={r as number} fill={fill as string} />)}
      {/* Glowing hanging lanterns & colorful memory ribbons */}
      {[[108, 114], [134, 122], [186, 120], [212, 112], [160, 104]].map(([lx, ly], i) => (
        <g key={i}>
          <line x1={lx} y1={ly - 14} x2={lx} y2={ly} stroke="#3a2a1a" strokeWidth="1.2" />
          <circle cx={lx} cy={ly + 4} r="9" fill="#f6c453" opacity="0.32" />
          <circle cx={lx} cy={ly + 4} r="4.5" fill="#fff0b3" stroke="#d99b26" strokeWidth="1.5" />
        </g>
      ))}
      <rect x="122" y="102" width="4" height="14" rx="1" fill="#e83e91" />
      <rect x="196" y="98" width="4" height="16" rx="1" fill="#3fa3c4" />
    </svg>
  ),
}

function OutingPoster({ id }: { id: string }) {
  const render = POSTERS[id]
  if (render) return <>{render()}</>
  return (
    <svg className="ssn-poster" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#0b3d91" />
      <circle cx="160" cy="100" r="56" fill="none" stroke="#d99b26" strokeWidth="4" />
      <path d="M142 134v-44l18-26 18 26v44Z" fill="#f4f1ea" />
    </svg>
  )
}

function Share() {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = linkTo(null, location.href)
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: document.title, text: 'Walk the 250-acre SSN Kalavakkam campus in your browser', url })
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast({ kind: 'note', title: 'Copy this link to share', text: url })
    }
  }
  return <button type="button" className="ssn-btn" onClick={share}><span aria-live="polite">{copied ? 'Link copied' : 'Share'}</span></button>
}

/** SSN memories, one press away. */
export function Explore() {
  const been = useSave((s) => s.outings)
  return (
    <Panel title="Explore SSN" onClose={() => show(null)} className="ssn-explore">
      <div className="ssn-explore-top">
        <p className="ssn-lead">{been.length ? `${been.length} of ${OUTINGS.length} memories visited. Pick one and you are there.` : `${OUTINGS.length} SSN memories, one press away.`}</p>
        <button type="button" className="ssn-btn ssn-strong" onClick={surprise}>Surprise me</button>
        <Share />
      </div>
      <ul className="ssn-outings">
        {OUTINGS.map((o, i) => (
          <li key={o.id}>
            <button type="button" onClick={() => explore(o.id)} data-first={i === 0 || undefined}>
              <OutingPoster id={o.id} />
              <span><strong>{o.name}</strong><small>{o.line}</small>{been.includes(o.id) && <i>Done</i>}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
