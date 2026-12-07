import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, ShieldCheck, X } from 'lucide-react'
import type { UserProfile } from '../types'
import { useWellness } from '../lib/wellness'
import { useFocusTrap } from '../lib/useFocusTrap'
import { Mark } from './Brand'

const GOALS = [
  'Feel more energized',
  'Build a gentle routine',
  'Move more consistently',
  'Support healthy skin',
  'Eat with more balance',
]

const AGES = ['Prefer not to say', 'Under 18', '18–24', '25–34', '35–44', '45–54', '55–64', '65+']
const DIETS = ['Flexible / no preference', 'Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-free', 'Dairy-free']

export function Onboarding() {
  const { onboardingOpen, closeOnboarding, profile, saveProfile } = useWellness()
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState<UserProfile>(profile)
  const dialog = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (onboardingOpen) {
      setDraft(profile)
      setStep(1)
    }
  }, [onboardingOpen, profile])

  useFocusTrap(onboardingOpen, dialog, closeOnboarding)

  if (!onboardingOpen) return null

  const set = (patch: Partial<UserProfile>) => setDraft((current) => ({ ...current, ...patch }))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!draft.first_name.trim()) return
    saveProfile(draft)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeOnboarding() }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" ref={dialog}>
        <button className="icon-button modal-close" onClick={closeOnboarding} aria-label="Close">
          <X size={18} />
        </button>

        <div className="modal-head">
          <span className="modal-mark"><Mark /></span>
          <div>
            <p className="modal-step">Step {step} of 2</p>
            <p className="modal-name">Vitalis</p>
          </div>
        </div>
        <div className="step-track" aria-hidden="true"><i style={{ width: step === 1 ? '50%' : '100%' }} /></div>

        <form onSubmit={submit}>
          {step === 1 ? (
            <>
              <p className="eyebrow">Let’s make this yours</p>
              <h2 id="onboarding-title">The basics.</h2>
              <p className="modal-lede">A name and one focus is enough. Everything stays on this device.</p>
              <div className="field-row">
                <label className="field">
                  <span>First name</span>
                  <input value={draft.first_name} onChange={(event) => set({ first_name: event.target.value })} placeholder="First name" autoComplete="given-name" autoFocus />
                </label>
                <label className="field">
                  <span>Last name <em>optional</em></span>
                  <input value={draft.last_name} onChange={(event) => set({ last_name: event.target.value })} placeholder="Last name" autoComplete="family-name" />
                </label>
              </div>
              <label className="field">
                <span>What would you like to focus on?</span>
                <select value={draft.goal} onChange={(event) => set({ goal: event.target.value })}>
                  {GOALS.map((goal) => <option key={goal}>{goal}</option>)}
                </select>
              </label>
              <button type="button" className="btn btn-primary btn-block" disabled={!draft.first_name.trim()} onClick={() => setStep(2)}>
                Continue <ArrowRight size={16} />
              </button>
              <p className="modal-note"><ShieldCheck size={13} /> No photos or medical records required.</p>
            </>
          ) : (
            <>
              <p className="eyebrow">Your wellness, your terms</p>
              <h2 id="onboarding-title">A little more context.</h2>
              <p className="modal-lede">Both answers are optional. They only shape the guidance you see.</p>
              <label className="field">
                <span>Age range</span>
                <select value={draft.age_range || 'Prefer not to say'} onChange={(event) => set({ age_range: event.target.value })}>
                  {AGES.map((age) => <option key={age}>{age}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Food preference</span>
                <select value={draft.diet_preference} onChange={(event) => set({ diet_preference: event.target.value })}>
                  {DIETS.map((diet) => <option key={diet}>{diet}</option>)}
                </select>
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="submit" className="btn btn-primary">Save my plan</button>
              </div>
              <p className="modal-note"><ShieldCheck size={13} /> General wellness guidance only, never a diagnosis.</p>
            </>
          )}
        </form>
      </section>
    </div>
  )
}
