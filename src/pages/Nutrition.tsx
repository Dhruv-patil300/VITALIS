import { useState, type FormEvent } from 'react'
import { ArrowRight, Plus, Settings2, Sparkles, Trash2 } from 'lucide-react'
import { shortDateLabel } from '../lib/date'
import { useWellness } from '../lib/wellness'
import { PageHeader } from './PageHeader'

const PRESETS: [string, string][] = [
  ['Greek yogurt & berries', 'Breakfast'],
  ['Lentil soup & greens', 'Lunch'],
  ['Roast chicken & vegetables', 'Dinner'],
  ['Apple & almond butter', 'Snack'],
]

export function Nutrition() {
  const { log, addMeal, removeMeal, profile, openOnboarding, coach, refreshCoach, isToday, selectedDate } = useWellness()
  const [draft, setDraft] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!draft.trim()) return
    addMeal(draft)
    setDraft('')
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Nutrition"
        title="Nourishment, your way."
        description="Regular meals, a variety of foods, and zero guilt. Your plate does not need to look like anyone else’s."
      >
        <span className="pill pill-lg">{log.meals.length} meals {isToday ? 'today' : 'that day'}</span>
      </PageHeader>

      <div className="detail-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">A balanced day</p>
              <h2 className="section-title">Build a plate that satisfies</h2>
            </div>
          </div>
          <div className="plate" aria-hidden="true">
            <span className="plate-grain" />
            <span className="plate-produce" />
            <span className="plate-protein" />
            <span className="plate-label plate-label-a">Produce</span>
            <span className="plate-label plate-label-b">Protein</span>
            <span className="plate-label plate-label-c">Grains</span>
          </div>
          <p className="body-copy">
            Aim for a mix across the day rather than a perfect meal. Include foods you enjoy,
            eat regularly, and adapt to allergies or needs with a qualified clinician.
          </p>
          <div className="chip-row chip-row-wrap">
            {PRESETS.map(([name, kind]) => (
              <button key={name} className="chip" onClick={() => addMeal(name, kind)}>
                <Plus size={12} /> {name}
              </button>
            ))}
          </div>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">{isToday ? 'Today’s log' : shortDateLabel(selectedDate)}</p>
              <h2 className="section-title">What you’ve eaten</h2>
            </div>
            <span className="pill">{log.meals.length}</span>
          </div>

          {log.meals.length === 0 ? (
            <div className="empty">
              <b>Nothing here yet</b>
              <p>Log your first meal below, or tap one of the ideas.</p>
            </div>
          ) : (
            <ul className="meal-list">
              {log.meals.map((meal) => (
                <li key={meal.id} className="meal-row">
                  <span className="meal-copy">
                    <b>{meal.name}</b>
                    <small>{meal.kind} · {meal.time}</small>
                  </span>
                  <button className="icon-ghost" aria-label={`Remove ${meal.name}`} onClick={() => removeMeal(meal.id)}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form className="quick-add" onSubmit={submit}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Add a meal or snack…" aria-label="Meal name" />
            <button className="btn btn-dark" type="submit" disabled={!draft.trim()}><Plus size={15} /> Log</button>
          </form>
        </article>
      </div>

      <div className="two-up">
        <article className="panel panel-compact">
          <p className="eyebrow">Your preferences</p>
          <h2 className="section-title">{profile.diet_preference}</h2>
          <p className="body-copy">Suggestions follow your eating style, allergies, budget, and favourite ingredients.</p>
          <button className="btn btn-ghost" onClick={openOnboarding}><Settings2 size={15} /> Update preferences</button>
        </article>
        <article className="coach-card coach-card-flat">
          <span className="coach-mark"><Sparkles size={18} /></span>
          <div>
            <b>A note on food</b>
            <p>{coach?.message ?? 'Food is fuel and comfort and culture. Skip strict targets and focus on variety, satisfaction, and regular meals.'}</p>
          </div>
          <button className="icon-button" aria-label="New nutrition tip" onClick={() => refreshCoach('nutrition')}><ArrowRight size={16} /></button>
        </article>
      </div>
    </div>
  )
}
