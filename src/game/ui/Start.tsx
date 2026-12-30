import { useState } from 'react'
import { usePlayerState } from '../../player'
import { useGame, type Avatar } from '../../state/store'
import { HAIRS, SKINS } from '../data/npcs'
import { questById } from '../data/quests'
import { begin, eraseAll } from '../director'
import { OUTINGS, askedFor, explore } from '../explore'
import { LAP } from '../data/rides'
import { lapTime } from '../gigs/rules'
import { endRun, startLap } from '../gigs/run'
import { currentStep, isDone, levelFor } from '../rules'
import { useSave } from '../save'
import { openCoffeeModal, show } from '../session'
import { Icon } from './parts'

const TOPS = [
  ['#0b3d91', 'SSN Blue'],
  ['#d99b26', 'Gold'],
  ['#f4f1ea', 'White'],
  ['#8c2d38', 'Maroon'],
  ['#1f6470', 'Teal'],
  ['#2f6e52', 'Green'],
  ['#e5d5b7', 'Cream'],
] as const
const BOTTOMS = [
  ['#1e2a42', 'Navy'],
  ['#34363c', 'Charcoal'],
  ['#6b5a48', 'Khaki'],
  ['#5c2f3b', 'Maroon'],
  ['#8a8f94', 'Grey'],
] as const
const NAMES = {
  skin: ['Tone 1', 'Tone 2', 'Tone 3', 'Tone 4', 'Tone 5', 'Tone 6'],
  hair: ['Black', 'Dark brown', 'Jet black', 'Brown', 'Grey'],
}

export function Look() {
  const avatar = useGame((s) => s.avatar), set = useGame((s) => s.set)
  const rows: [keyof Avatar, string, (readonly [string, string])[]][] = [
    ['skin', 'Skin', SKINS.map((c, i) => [c, NAMES.skin[i]] as const)],
    ['hair', 'Hair', HAIRS.map((c, i) => [c, NAMES.hair[i]] as const)],
    ['top', 'Top', [...TOPS]],
    ['bottom', 'Trousers', [...BOTTOMS]],
  ]
  return (
    <div className="ssn-look">
      <svg viewBox="0 0 60 120" aria-hidden="true">
        <path d="M20 62h20l-1 48h-8l-1-34-1 34h-8Z" fill={avatar.bottom} />
        <path d="M17 34q13-7 26 0l5 28-6 2-3-12v14H21V52l-3 12-6-2Z" fill={avatar.top} />
        <circle cx="30" cy="19" r="11" fill={avatar.skin} />
        <path d="M18.5 20q-1-13 11.5-13t11.5 13q-3-7-11.5-7t-11.5 7Z" fill={avatar.hair} />
        <path d="M20 110h10v5H18ZM31 110h9l2 5H31Z" fill="#121c2e" />
      </svg>
      <div>
        {rows.map(([key, label, colors]) => (
          <fieldset key={key} className="ssn-swatches">
            <legend>{label}</legend>
            {colors.map(([color, name]) => (
              <label key={color} title={name}>
                <input
                  type="radio"
                  name={`look-${key}`}
                  aria-label={`${label}: ${name}`}
                  checked={avatar[key].toLowerCase() === color.toLowerCase()}
                  onChange={() => set({ avatar: { ...avatar, [key]: color } })}
                />
                <span style={{ background: color }} />
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </div>
  )
}

export function Controls() {
  const touch = usePlayerState((s) => s.touch)
  const rows = touch
    ? [
        ['Left thumb', 'Walk'],
        ['Drag the view', 'Look around'],
        ['Blue button', 'Talk or use'],
        ['Double arrow', 'Run'],
        ['Arrow off a line', 'Jump'],
        ['Eye', 'Change the camera'],
        ['On a scooter', 'Hold Boost or Drift'],
      ]
    : [
        ['W A S D', 'Walk'],
        ['Mouse', 'Look around'],
        ['E', 'Talk or use'],
        ['Shift', 'Run'],
        ['Space', 'Jump'],
        ['V', 'Change the camera'],
        ['C', 'Sit down'],
        ['B', 'Get off'],
        ['On a scooter', 'Shift boost, Space drift, H horn'],
        ['X', 'Explore'],
        ['M', 'Map'],
        ['J', 'Journal'],
        ['O', 'Options'],
      ]
  return <dl className="ssn-controls">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}

const reveal = (e: { currentTarget: HTMLDetailsElement }) => { if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' }) }

/** SSN start panel framed in royal blue, sandstone, and gold with the live campus behind it. */
export function Start() {
  const started = useSave((s) => s.started), progress = useGame((s) => s.questStep), xp = useGame((s) => s.xp), [erase, setErase] = useState(false)
  const story = questById('story')!, step = currentStep(story, progress), done = isDone(story, progress), level = levelFor(xp), asked = askedFor(location.search), best = useSave((s) => s.gigBest.lap)
  return (
    <main className="ssn-start">
      <div className="ssn-facade">
        <header className="ssn-title">
          <h1>Back at SSN</h1>
          <p>Walk the 250-acre Kalavakkam campus again, right in your browser.</p>
        </header>
        <div className="ssn-jali" aria-hidden="true" />
        <div className="ssn-modes" data-even={started ? '1' : undefined}>
          {asked && (
            <button type="button" className="ssn-way ssn-way-main" onClick={() => { begin('roam', !started); explore(asked.id) }}>
              <strong>{asked.name}</strong><span>{asked.line}</span><Icon name="next" />
            </button>
          )}
          <button type="button" className="ssn-way ssn-way-main" onClick={() => { begin('roam', !started); startLap() }}>
            <strong>Campus Dash</strong><span>{best ? `${LAP.title}. Your best is ${lapTime(best)}` : 'Collect puffs & chai, hit ramps, race the 8 AM bell'}</span><Icon name="next" />
          </button>
          {started && (
            <button type="button" className="ssn-way" onClick={() => begin(step ? 'story' : 'roam', false)}>
              <strong>Continue</strong><span>{step ? step.text : `Level ${level.number}, ${level.name}`}</span><Icon name="next" />
            </button>
          )}
          <button type="button" className="ssn-way" onClick={() => begin('story', !started)} disabled={done}>
            <strong>4 Years in 5 Minutes</strong><span>{done ? 'Finished. Side quests are in the journal' : 'OMR Main Gate to Main Auditorium Farewell'}</span><Icon name="next" />
          </button>
          <button type="button" className="ssn-way" onClick={() => { begin('roam', !started); show('explore') }}>
            <strong>Explore</strong><span>{OUTINGS.length} SSN memories, one press away</span><Icon name="next" />
          </button>
          <button type="button" className="ssn-way" onClick={() => begin('roam', !started)}>
            <strong>Free roam</strong><span>No goals. Just walk the campus</span><Icon name="next" />
          </button>
          <button type="button" className="ssn-way" onClick={() => begin('tour', !started)}>
            <strong>Guided tour</strong><span>20 stops, about three minutes</span><Icon name="next" />
          </button>
        </div>
        <details className="ssn-fold" onToggle={reveal}><summary>Look</summary><Look /></details>
        <details className="ssn-fold" onToggle={reveal}><summary>Controls</summary><Controls /></details>
        <footer className="ssn-foot">
          <p><button type="button" className="ssn-coffee-inline" onClick={openCoffeeModal}>☕ Grab me a coffee — keep SSN online</button></p>
          <p><strong>Created by Balan (Chemical Engineering, 2021–2025).</strong> Unofficial SSN alumni project, not affiliated with or approved by SSN College of Engineering.</p>
          {started && (erase
            ? <p className="ssn-erase" role="alert">Erase all progress on this device? <button type="button" onClick={() => { eraseAll(); endRun(); setErase(false) }}>Yes, start new</button> <button type="button" onClick={() => setErase(false)}>Keep it</button></p>
            : <button type="button" className="ssn-link" onClick={() => setErase(true)}>New game</button>)}
        </footer>
      </div>
    </main>
  )
}
