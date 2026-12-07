import { useRef, useState } from 'react'
import { ArrowRight, Camera, Check, PenLine, Save, ShieldCheck, Sparkles } from 'lucide-react'
import { captureSkinPhoto } from '@vitalis/mobile'
import { dateLabel, shortDateLabel } from '../lib/date'
import { useWellness } from '../lib/wellness'
import { PageHeader } from './PageHeader'

const STEPS: [string, string][] = [
  ['Gentle cleanse', 'A comfortable, non-stripping wash'],
  ['Moisturizer', 'Keep your skin feeling hydrated'],
  ['Broad-spectrum SPF', 'Daily protection, reapplied as directed'],
]

export function Skincare() {
  const { log, toggleRoutine, toast, coach, refreshCoach, journal, saveSkinNote, isToday, selectedDate } = useWellness()
  const [note, setNote] = useState('')
  const [preview, setPreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const objectUrl = useRef<string | null>(null)
  const done = STEPS.filter(([name]) => log.routine.includes(name)).length

  const saveNote = async () => {
    if (!note.trim() || saving) return
    setSaving(true)
    try {
      const saved = await saveSkinNote(note)
      if (saved) setNote('')
    } finally {
      setSaving(false)
    }
  }

  const addPhoto = async () => {
    try {
      const url = await captureSkinPhoto()
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = url
      setPreview(url)
      toast('Photo added — it stays on this device')
    } catch {
      toast('Camera is unavailable or permission was declined')
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Skincare"
        title="Care that feels like you."
        description="Three simple steps, a journal for what you notice, and no pressure to be perfect."
      >
        <span className="pill pill-lg">{done} of {STEPS.length} steps {isToday ? 'today' : 'that day'}</span>
      </PageHeader>

      <div className="detail-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">{isToday ? 'Your morning' : shortDateLabel(selectedDate)}</p>
              <h2 className="section-title">A fresh start</h2>
            </div>
            <Sparkles size={17} className="muted" />
          </div>
          <div className="routine-list">
            {STEPS.map(([name, detail], index) => {
              const checked = log.routine.includes(name)
              return (
                <button key={name} className={`routine ${checked ? 'is-done' : ''}`} onClick={() => toggleRoutine(name)} aria-pressed={checked}>
                  <span className="step-index">{checked ? <Check size={13} /> : index + 1}</span>
                  <span className="routine-copy">
                    <b>{name}</b>
                    <small>{detail}</small>
                  </span>
                  <span className="habit-check">{checked && <Check size={12} />}</span>
                </button>
              )
            })}
          </div>
          <p className="panel-note">Introduce one product at a time and notice how your skin responds.</p>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Skin journal</p>
              <h2 className="section-title">What did you notice?</h2>
            </div>
            <PenLine size={17} className="muted" />
          </div>
          <label className="field">
            <span>Private note for {dateLabel(selectedDate)}</span>
            <textarea
              rows={4}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="A product you liked, a change you saw, how your skin felt…"
            />
          </label>
          <button className="btn btn-primary btn-block" onClick={() => void saveNote()} disabled={!note.trim() || saving}>
            <Save size={15} /> {saving ? 'Saving…' : 'Save journal entry'}
          </button>

          <div className="journal-photo">
            <div>
              <b>Optional photo</b>
              <p>Stays on this device. It is never uploaded.</p>
            </div>
            <button className="btn btn-ghost" onClick={() => void addPhoto()}>
              <Camera size={15} /> Add photo
            </button>
          </div>
          {preview && <img className="photo-preview" src={preview} alt="Private skin journal preview" />}

          <p className="panel-note"><ShieldCheck size={14} /> General wellness guidance, not medical advice.</p>
        </article>
      </div>

      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Kept for you</p>
            <h2 className="section-title">Recent journal entries</h2>
          </div>
          <span className="pill">{journal.length} saved</span>
        </div>
        {journal.length === 0 ? (
          <div className="empty empty-tight">
            <b>Nothing written yet</b>
            <p>Notes you save here come back when you return — on this device or through the local API.</p>
          </div>
        ) : (
          <ul className="journal-list">
            {journal.slice(0, 6).map((entry) => (
              <li key={entry.id}>
                <span>{shortDateLabel(entry.date)}</span>
                <p>{entry.notes}</p>
              </li>
            ))}
          </ul>
        )}
      </article>

      <section className="coach-card">
        <span className="coach-mark"><Sparkles size={18} /></span>
        <div>
          <b>A gentle skincare reminder</b>
          <p>{coach?.message ?? 'Keep it simple: cleanse, moisturize, protect. Give a new product a couple of weeks before judging it.'}</p>
        </div>
        <button className="btn btn-ghost" onClick={() => refreshCoach('skincare')}>
          New tip <ArrowRight size={15} />
        </button>
      </section>
    </div>
  )
}
