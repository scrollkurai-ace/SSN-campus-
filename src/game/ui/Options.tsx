import { useState } from 'react'
import { useGame } from '../../state/store'
import { TIME_PRESETS } from '../../world/ssnLandmarks'
import { eraseAll } from '../director'
import { explore } from '../explore'
import { SEASONS, lightAt } from '../rules'
import { useSave } from '../save'
import { openCoffeeModal, show } from '../session'
import { Choice, Panel } from './parts'
import { Controls, Look } from './Start'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const PRESET_NOTES: Record<string, string> = {
  'morning-rush': 'Crisp 8:00 AM sun & clear skies',
  'golden-hour': 'Warm 5:30 PM glow & Mech Grounds cricket',
  'instincts-night': '9:00 PM night lights & Clock Tower fun',
}

export function Options() {
  const g = useGame(), s = useSave(), [erase, setErase] = useState(false)
  const applyPreset = (p: (typeof TIME_PRESETS)[number]) => {
    g.setHour(p.hour)
    g.set({ weather: p.weather })
    s.put({ fest: p.fest })
  }
  const activePreset = TIME_PRESETS.find((p) => Math.abs(g.hour - p.hour) < 0.2 && g.weather === p.weather && s.fest === p.fest)?.id

  return (
    <Panel title="Options" onClose={() => show(null)} className="ssn-options">
      <section>
        <h3>Time of day</h3>
        <div className="ssn-presets" role="group" aria-label="Time of day presets">
          {TIME_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="ssn-preset"
              data-on={activePreset === p.id || undefined}
              aria-pressed={activePreset === p.id}
              onClick={() => applyPreset(p)}
            >
              <strong>{p.label}</strong>
              <small>{PRESET_NOTES[p.id] ?? `${p.hour}:00`}</small>
            </button>
          ))}
        </div>
        <label className="ssn-time" htmlFor="ssn-hour"><b>{lightAt(g.hour)}</b></label>
        <input
          id="ssn-hour"
          type="range"
          min={0}
          max={23.75}
          step={0.25}
          value={Math.floor(g.hour * 4) / 4}
          onChange={(e) => g.setHour(Number(e.target.value))}
          aria-label="Move the sun"
          aria-valuetext={lightAt(g.hour)}
          data-first
        />
        <Choice
          label="Speed of time"
          value={s.pace}
          options={[[0, 'Stopped'], [0.25, 'Slow'], [0.5, 'Normal'], [1, 'Quick'], [4, 'Fast']]}
          onChange={(pace) => s.put({ pace })}
          note="How fast the sun moves. It waits while a panel is open."
        />
        <Choice
          label="Weather"
          value={g.weather}
          options={[['clear', 'Clear'], ['fog', 'Coastal mist'], ['rain', 'Chennai rain']]}
          onChange={(weather) => g.set({ weather })}
        />
        <Choice
          label="Season"
          value={s.season}
          options={SEASONS.map((x) => [x, cap(x)] as const)}
          onChange={(season) => s.put({ season })}
        />
        <div className="ssn-fest">
          <h4>Instincts &amp; Invente Fest</h4>
          <p>{s.fest ? 'The OAT stage, Invente booths and fest lights are lit across campus.' : 'Sets up the Instincts stage, Invente booths and fest lights, and takes you there after dark.'}</p>
          <button type="button" className="ssn-btn ssn-strong" onClick={() => explore('instincts')}>{s.fest ? 'Go to Instincts stage' : 'Set it up and go'}</button>
          {s.fest && <button type="button" className="ssn-btn" onClick={() => s.put({ fest: false })}>Pack it away</button>}
        </div>
      </section>
      <section>
        <h3>View and sound</h3>
        <Choice label="Camera" value={g.view} options={[['third', 'Behind you'], ['first', 'Through your eyes']]} onChange={(view) => g.set({ view })} />
        <Choice label="Graphics" value={g.quality} options={[['low', 'Light'], ['medium', 'Balanced'], ['high', 'Best']]} onChange={(quality) => g.set({ quality })} note="Pick Light if the picture stutters or the phone gets warm." />
        <Choice label="Sound" value={g.muted ? 'off' : 'on'} options={[['on', 'On'], ['off', 'Off']]} onChange={(v) => g.set({ muted: v === 'off' })} />
        <Choice label="Motion" value={s.calm === null ? 'auto' : s.calm ? 'less' : 'full'} options={[['auto', 'Same as device'], ['less', 'Less'], ['full', 'Full']]} onChange={(v) => s.put({ calm: v === 'auto' ? null : v === 'less' })} />
      </section>
      <section><h3>Look</h3><Look /></section>
      <section><h3>Controls</h3><Controls /></section>
      <section className="ssn-credits">
        <h3>About and credits</h3>
        <p><strong>Created by Balan (Chemical Engineering, 2021–2025).</strong></p>
        <p><button type="button" className="ssn-coffee-inline" onClick={openCoffeeModal}>☕ Grab me a coffee — keep SSN online</button></p>
        <p>Unofficial SSN alumni project, not affiliated with or approved by SSN College of Engineering.</p>
        <p>Built on the MIT-licensed open-source 3D campus engine originally created by <a href="https://github.com/sshivanshg" target="_blank" rel="noopener noreferrer">sshivanshg</a>.</p>
        <p>Synthesized campus layout representing SSN College of Engineering, Kalavakkam, OMR, Chennai. Not an official survey.</p>
        <p><a href={`${import.meta.env.BASE_URL}campus-outlines.json`} download>Download the outline data</a> (<code>campus-outlines.json</code>).</p>
        <p>Built with free software. <a href={`${import.meta.env.BASE_URL}licences.txt`} target="_blank" rel="noopener noreferrer">Read the licences</a>.</p>
        <p>Spaces marked <span className="ssn-guess">Approx.</span> are warm alumni-memory reconstructions rather than measured architectural drawings.</p>
        <p>Every character you meet on campus is fictional and inspired by classic canteen favourites. Any likeness to a real person is accidental.</p>
      </section>
      <section>
        <h3>Start again</h3>
        {erase ? (
          <div className="ssn-erase" role="alert" ref={(e) => e?.scrollIntoView({ block: 'end' })}>
            <p>This erases your XP, quests, badges, finds and walking distance on this device. It cannot be undone.</p>
            <button type="button" className="ssn-btn ssn-danger" onClick={eraseAll}>Erase everything</button> <button type="button" className="ssn-btn" onClick={() => setErase(false)}>Keep my progress</button>
          </div>
        ) : <button type="button" className="ssn-btn" onClick={() => setErase(true)}>Erase progress</button>}
        <button type="button" className="ssn-btn" onClick={() => show('start')}>Back to the start screen</button>
      </section>
    </Panel>
  )
}
