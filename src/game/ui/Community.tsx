import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { uiChime } from '../../env'
import { ALUMNI_AVENUE } from '../../world/ssnLandmarks'
import { clanById } from '../data/clans'
import { lapTime } from '../gigs/rules'
import { useSave } from '../save'
import { openAlumniTree, show, toast, useSession } from '../session'
import {
  ALUMNI_MAX_YEAR,
  ALUMNI_MIN_YEAR,
  ALUMNI_YEARS_DESC,
  DEPARTMENT_LABELS,
  fetchAllPlaqueMemories,
  fetchDashLeaderboard,
  fetchPlaqueMemories,
  isSupabaseConfigured,
  plaqueForBatchYear,
  postPlaqueMemory,
  submitDashScore,
  yearFromPlaqueId,
  type DashScore,
  type Department,
  type PlaqueId,
  type PlaqueMemory,
} from '../supabase'
import { Panel } from './parts'

const DEPARTMENTS: readonly Department[] = [
  'CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Chemical', 'Biomedical', 'Civil', 'Sciences', 'Alumni',
]
const PROFILE_KEY = 'ssn-alumni-profile'
const SUBMIT_COOLDOWN_MS = 10_000
interface Profile { name: string; batch: number; dept: Department }

function readProfile(): Profile {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Partial<Profile> | null
    if (raw && typeof raw.name === 'string' && Number.isFinite(raw.batch)) {
      const dept = DEPARTMENTS.includes(raw.dept as Department) ? (raw.dept as Department) : 'Chemical'
      return {
        name: raw.name.slice(0, 40),
        batch: Math.min(ALUMNI_MAX_YEAR, Math.max(ALUMNI_MIN_YEAR, Math.round(Number(raw.batch)))),
        dept,
      }
    }
  } catch { /* ignore blocked storage */ }
  return { name: '', batch: 2025, dept: 'Chemical' }
}
function saveProfile(p: Profile) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)) } catch { /* ignore blocked storage */ }
}

const formatDate = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function GuestbookPanel() {
  const activePlaque = useSession((s) => s.activePlaque)
  const isAll = activePlaque === 'all'
  const plaque = isAll ? null : (ALUMNI_AVENUE.plaques.find((p) => p.id === activePlaque) ?? ALUMNI_AVENUE.plaques[0])
  const [notes, setNotes] = useState<PlaqueMemory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [posting, setPosting] = useState(false)
  const [profile, setProfile] = useState<Profile>(readProfile)
  const [deptFilter, setDeptFilter] = useState<Department | 'All'>('All')
  const [yearFilter, setYearFilter] = useState<string>('All')
  const [message, setMessage] = useState('')
  const tabsRef = useRef<HTMLDivElement>(null)
  const lastPostAt = useRef(0)
  const configured = isSupabaseConfigured()

  // Keep form batch year synced with the plaque the visitor clicked or pressed E on.
  useEffect(() => {
    if (!isAll) {
      const y = yearFromPlaqueId(activePlaque)
      setProfile((p) => (p.batch === y ? p : { ...p, batch: y }))
      setYearFilter('All')
    }
  }, [activePlaque, isAll])

  // Center the active batch chip in the scrollable strip.
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
    })
  }, [activePlaque])

  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    const load = isAll ? fetchAllPlaqueMemories(100) : fetchPlaqueMemories(activePlaque, 60)
    load
      .then((rows) => { if (live) setNotes(rows) })
      .catch(() => { if (live) setError('Could not load live memories right now. Showing local memories.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [activePlaque, isAll])

  const filteredNotes = useMemo(() => notes.filter((n) => {
    if (deptFilter !== 'All' && n.department !== deptFilter) return false
    if (yearFilter !== 'All' && String(n.batch_year) !== yearFilter) return false
    return true
  }), [notes, deptFilter, yearFilter])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!configured) { setError('Live posting is offline until Supabase environment variables are set.'); return }
    const waitMs = SUBMIT_COOLDOWN_MS - (Date.now() - lastPostAt.current)
    if (waitMs > 0) { setError(`Please wait ${Math.ceil(waitMs / 1000)}s before pinning another memory.`); return }
    const name = profile.name.trim(), text = message.trim()
    const batchYear = Math.round(profile.batch)
    if (name.length < 2) { setError('Please enter your name (at least 2 letters).'); return }
    if (!Number.isFinite(batchYear) || batchYear < ALUMNI_MIN_YEAR || batchYear > ALUMNI_MAX_YEAR) {
      setError(`Please select a batch year between ${ALUMNI_MIN_YEAR} and ${ALUMNI_MAX_YEAR}.`)
      return
    }
    if (text.length < 4 || text.length > 280) { setError('Share a short memory (4 to 280 characters).'); return }
    const destination: PlaqueId = plaqueForBatchYear(batchYear)
    const tempId = `temp-${Date.now()}`
    const optimistic: PlaqueMemory = {
      id: tempId,
      plaque_id: destination,
      author_name: name,
      batch_year: batchYear,
      department: profile.dept,
      message: text,
      created_at: new Date().toISOString(),
    }
    setPosting(true)
    setError('')
    setNotes((prev) => [optimistic, ...prev])
    setMessage('')
    try {
      saveProfile({ ...profile, name, batch: batchYear })
      const saved = await postPlaqueMemory({
        plaque_id: destination,
        author_name: name,
        batch_year: batchYear,
        department: profile.dept,
        message: text,
      })
      setNotes((prev) => prev.map((n) => (n.id === tempId ? saved : n)))
      lastPostAt.current = Date.now()
      uiChime('collect')
      toast({
        kind: 'note',
        title: `Pinned to ${batchYear} plaque`,
        text: 'Thank you for leaving a piece of your SSN story.',
      })
    } catch {
      setNotes((prev) => prev.filter((n) => n.id !== tempId))
      setMessage(text)
      setError('Could not post right now. Please try again in a moment.')
    } finally {
      setPosting(false)
    }
  }

  return (
    <Panel
      title={isAll ? 'SSN Alumni Memories Tree' : 'Alumni Avenue Guestbook'}
      onClose={() => show(null)}
      className="ssn-community"
      aside={<span className="ssn-level">{isAll ? '1996–2027' : plaque?.year}</span>}
    >
      <div ref={tabsRef} className="ssn-chips" role="tablist" aria-label="Select Alumni Tree or batch plaque (1996–2027)">
        <button
          type="button"
          role="tab"
          aria-selected={isAll}
          data-first={isAll || undefined}
          onClick={() => useSession.setState({ activePlaque: 'all' })}
        >
          All Batches · Alumni Tree
        </button>
        {[...ALUMNI_AVENUE.plaques].reverse().map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === activePlaque}
            data-first={p.id === activePlaque || undefined}
            onClick={() => useSession.setState({ activePlaque: p.id as PlaqueId })}
          >
            {p.year}
          </button>
        ))}
      </div>

      <section className="ssn-plaque-hero">
        <h3>{isAll ? 'Memories Beneath the Alumni Tree (1996–2027)' : `${plaque!.year} · ${plaque!.title}`}</h3>
        <p>{isAll ? 'All 32 batches from 1996 to 2027, right beside the Main Auditorium. Share a memory and watch it live across visits.' : plaque!.note}</p>
      </section>

      <form className="ssn-form" onSubmit={(e) => void submit(e)}>
        <div className="ssn-form-row">
          <label>
            <span>Your name</span>
            <input
              type="text"
              maxLength={40}
              placeholder="e.g. Balan"
              value={profile.name}
              onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </label>
          <label>
            <span>Batch year</span>
            <select
              aria-label="Batch year"
              value={String(profile.batch)}
              onChange={(e) => {
                const next = Number(e.target.value)
                setProfile((p) => ({ ...p, batch: next }))
              }}
            >
              {ALUMNI_YEARS_DESC.map((y) => (
                <option key={y} value={String(y)}>{y === 2025 ? '2025 (2021–2025)' : y}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Dept</span>
            <select
              aria-label="Department"
              value={profile.dept}
              onChange={(e) => setProfile((p) => ({ ...p, dept: e.target.value as Department }))}
            >
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>)}
            </select>
          </label>
        </div>
        <label>
          <span>Leave a memory {isAll ? `for the ${profile.batch} plaque` : `on the ${plaque!.year} plaque`}</span>
          <textarea
            rows={2}
            maxLength={280}
            placeholder="Clock Tower evenings, canteen puffs, late lab runs, ChemE & BME memories..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </label>
        <div className="ssn-form-actions">
          <small>{configured ? `${message.trim().length}/280` : 'Viewing offline sample memories'}</small>
          <button type="submit" className="ssn-btn ssn-strong" disabled={posting || !configured}>
            {posting ? 'Posting…' : 'Pin memory'}
          </button>
        </div>
      </form>

      {error && <p className="ssn-error" role="alert">{error}</p>}

      <section>
        <div className="ssn-form-actions ssn-board-nav">
          <h3>Notes from alumni <small>{loading ? 'Loading…' : `${filteredNotes.length} shown`}</small></h3>
          <div className="ssn-form-row" style={{ gridTemplateColumns: '1fr 1fr', maxWidth: 320 }}>
            <label>
              <span>Department</span>
              <select
                aria-label="Filter by department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as Department | 'All')}
              >
                <option value="All">All depts</option>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>)}
              </select>
            </label>
            <label>
              <span>Batch year</span>
              <select
                aria-label="Filter by batch year"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="All">All years (1996–2027)</option>
                {ALUMNI_YEARS_DESC.map((y) => <option key={y} value={String(y)}>{y}</option>)}
              </select>
            </label>
          </div>
        </div>
        {!loading && filteredNotes.length === 0 && !error && (
          <p className="ssn-hint">{notes.length ? 'No memories match this filter yet.' : 'Be the first alumnus to pin a memory for this batch.'}</p>
        )}
        <ul className="ssn-note-list">
          {filteredNotes.map((n) => (
            <li key={n.id}>
              <p>{n.message}</p>
              <small>
                <strong>{n.author_name}</strong> · {DEPARTMENT_LABELS[n.department] ?? n.department} &apos;{String(n.batch_year).slice(-2)}
                {` · ${n.batch_year} plaque`} · {formatDate(n.created_at)}
              </small>
            </li>
          ))}
        </ul>
      </section>
    </Panel>
  )
}

export function LeaderboardPanel() {
  const lastDash = useSession((s) => s.lastDash)
  const house = useSave((s) => s.clan)
  const bestLap = useSave((s) => s.gigBest.lap)
  const [rows, setRows] = useState<DashScore[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [posting, setPosting] = useState(false)
  const [profile, setProfile] = useState<Profile>(readProfile)
  const lastSubmitAt = useRef(0)
  const configured = isSupabaseConfigured()

  const candidate = lastDash && !lastDash.posted && lastDash.time >= 20 && lastDash.time <= 600
    ? lastDash
    : (!lastDash?.posted && bestLap !== undefined && bestLap >= 20 && bestLap <= 600 ? { time: bestLap, puffs: 0 } : null)

  const load = () => {
    if (!configured) { setLoading(false); return }
    setLoading(true)
    setError('')
    fetchDashLeaderboard(50)
      .then((list) => setRows(list))
      .catch(() => setError('Could not load the live leaderboard right now.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [configured])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!candidate) return
    const waitMs = SUBMIT_COOLDOWN_MS - (Date.now() - lastSubmitAt.current)
    if (waitMs > 0) { setError(`Please wait ${Math.ceil(waitMs / 1000)}s before submitting again.`); return }
    const name = profile.name.trim()
    if (name.length < 2) { setError('Please enter your name (at least 2 letters).'); return }
    setPosting(true)
    setError('')
    try {
      saveProfile({ ...profile, name })
      await submitDashScore({
        player_name: name.slice(0, 32),
        batch_year: profile.batch,
        house,
        time_seconds: candidate.time,
        puffs: candidate.puffs,
      })
      useSession.setState((s) => ({ lastDash: s.lastDash ? { ...s.lastDash, posted: true } : { time: candidate.time, puffs: candidate.puffs, posted: true } }))
      lastSubmitAt.current = Date.now()
      uiChime('success')
      toast({ kind: 'note', title: 'Run submitted!', text: `${lapTime(candidate.time)} is now on the global Campus Dash board.` })
      load()
    } catch {
      setError('Could not submit this run right now. Please try again.')
    } finally {
      setPosting(false)
    }
  }

  return (
    <Panel title="Campus Dash Leaderboard" onClose={() => show(null)} className="ssn-community" aside={<span className="ssn-level">Top 50</span>}>
      <div className="ssn-form-actions ssn-board-nav">
        <p className="ssn-hint">619.8 m Kalavakkam ring-road loop. Fastest runs to beat the 8:00 AM bell.</p>
        <button type="button" className="ssn-btn" onClick={openAlumniTree}>Alumni Tree Guestbook</button>
      </div>

      {!configured ? (
        <p className="ssn-hint">Global leaderboard is offline because Supabase environment variables are not set.</p>
      ) : (
        <>
          {candidate && (
            <form className="ssn-form" onSubmit={(e) => void submit(e)}>
              <h3>Submit your run: <strong>{lapTime(candidate.time)}</strong> · {candidate.puffs} puffs</h3>
              <div className="ssn-form-row">
                <label>
                  <span>Your name</span>
                  <input
                    type="text"
                    maxLength={32}
                    placeholder="e.g. Divya S."
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                    data-first
                    required
                  />
                </label>
                <label>
                  <span>Batch</span>
                  <select
                    aria-label="Batch year"
                    value={String(profile.batch)}
                    onChange={(e) => setProfile((p) => ({ ...p, batch: Number(e.target.value) }))}
                  >
                    {ALUMNI_YEARS_DESC.map((y) => <option key={y} value={String(y)}>{y}</option>)}
                  </select>
                </label>
              </div>
              <div className="ssn-form-actions">
                <small>{house ? `House: ${clanById(house).name}` : 'No house picked yet'}</small>
                <button type="submit" className="ssn-btn ssn-strong" disabled={posting}>{posting ? 'Submitting…' : 'Post lap time'}</button>
              </div>
            </form>
          )}

          {error && <p className="ssn-error" role="alert">{error}</p>}

          {loading ? (
            <p className="ssn-hint">Loading leaderboard…</p>
          ) : rows.length === 0 && !error ? (
            <p className="ssn-hint">No runs posted yet. Complete a Campus Dash lap and claim #1!</p>
          ) : (
            <ol className="ssn-board">
              {rows.map((r, i) => {
                const info = r.house ? clanById(r.house) : null
                return (
                  <li key={r.id}>
                    <span className="ssn-rank">#{i + 1}</span>
                    <span className="ssn-who">
                      <strong>{r.player_name}</strong>
                      <small>&apos;{String(r.batch_year).slice(-2)}{info ? ` · ${info.name}` : ''}</small>
                    </span>
                    <span className="ssn-puffs">{r.puffs} puffs</span>
                    <b className="ssn-time">{lapTime(Number(r.time_seconds))}</b>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </Panel>
  )
}
