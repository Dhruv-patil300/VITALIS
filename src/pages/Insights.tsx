import { ArrowRight, Award, CalendarHeart, Flame, Moon, Sparkles, TrendingUp, Waves } from 'lucide-react'
import { shortDateLabel } from '../lib/date'
import { litres } from '../lib/format'
import { useWellness } from '../lib/wellness'
import { PageHeader } from './PageHeader'

function focusForGoal(goal: string): string {
  const lower = goal.toLowerCase()
  if (lower.includes('skin')) return 'skincare'
  if (lower.includes('eat') || lower.includes('food')) return 'nutrition'
  if (lower.includes('move') || lower.includes('energy')) return 'movement'
  return 'general'
}

const MOOD_LABELS = ['', 'Low', 'Tender', 'Okay', 'Good', 'Bright']

export function Insights() {
  const {
    history, habits, profile, streak, weekMinutes, log, coach, refreshCoach, setPage,
    heat, moodTrend, waterTrend, sleepTrend, habitRates, settings, selectedDate, countOn,
  } = useWellness()
  const total = habits.length || 1
  const weekChecks = history.reduce((sum, day) => sum + day.count, 0)
  const completion = Math.round((weekChecks / (total * 7)) * 100)
  const maxCount = Math.max(total, ...history.map((day) => day.count), 1)
  const today = history[history.length - 1]
  const weekday = (date: Date) => new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date)
  const heatTotal = heat.reduce((sum, day) => sum + day.count, 0)
  const waterMax = Math.max(settings.waterGoal, ...waterTrend.map((day) => day.water), 1)
  const loggedMoods = moodTrend.filter((day) => day.mood !== null)
  const moodAverage = loggedMoods.length
    ? Math.round((loggedMoods.reduce((sum, day) => sum + (day.mood ?? 0), 0) / loggedMoods.length) * 10) / 10
    : null
  const sleepLogged = sleepTrend.filter((day) => day.hours > 0)
  const sleepAverage = sleepLogged.length
    ? Math.round((sleepLogged.reduce((sum, day) => sum + day.hours, 0) / sleepLogged.length) * 10) / 10
    : null
  const sleepMax = Math.max(10, ...sleepTrend.map((day) => day.hours))
  const bestDay = history.reduce((best, day) => (day.count > best.count ? day : best), history[0])
  const topHabit = [...habitRates].sort((left, right) => right.percent - left.percent)[0]

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Insights"
        title="Notice how far you’ve come."
        description="Your last month, drawn from what you actually logged — not a comparison to anyone else."
      />

      <div className="stat-row">
        <article className="stat-card">
          <span className="icon-chip chip-moss"><TrendingUp size={17} /></span>
          <strong>{completion}%</strong>
          <span>weekly completion</span>
        </article>
        <article className="stat-card">
          <span className="icon-chip chip-clay"><Flame size={17} /></span>
          <strong>{streak}</strong>
          <span>day streak</span>
        </article>
        <article className="stat-card">
          <span className="icon-chip chip-sky"><Sparkles size={17} /></span>
          <strong>{weekMinutes}<small> min</small></strong>
          <span>movement this week</span>
        </article>
        <article className="stat-card">
          <span className="icon-chip chip-rose"><CalendarHeart size={17} /></span>
          <strong>{heatTotal}</strong>
          <span>check-ins in 5 weeks</span>
        </article>
      </div>

      <article className="review">
        <div className="review-copy">
          <p className="eyebrow">Your week, in review</p>
          <h2 className="section-title">
            {weekChecks === 0 ? 'A quiet week to begin with.' : `You showed up ${weekChecks} ${weekChecks === 1 ? 'time' : 'times'}.`}
          </h2>
          <p className="body-copy">
            {topHabit && topHabit.percent > 0
              ? `“${topHabit.name}” is your steadiest habit right now. Build the rest of the week around that one.`
              : 'Nobody starts with a perfect week. Pick one habit and let the others wait.'}
          </p>
        </div>
        <ul className="review-facts">
          <li>
            <span>Steadiest habit</span>
            <b>{topHabit && topHabit.percent > 0 ? topHabit.name : 'Not yet'}</b>
            <small>{topHabit && topHabit.percent > 0 ? `${topHabit.percent}% of days` : 'log a few days'}</small>
          </li>
          <li>
            <span>Strongest day</span>
            <b>{bestDay && bestDay.count > 0 ? shortDateLabel(bestDay.key) : 'Not yet'}</b>
            <small>{bestDay && bestDay.count > 0 ? `${bestDay.count} check-ins` : 'no check-ins'}</small>
          </li>
          <li>
            <span>Sleep, averaged</span>
            <b>{sleepAverage ? `${sleepAverage} h` : 'Not yet'}</b>
            <small>{sleepLogged.length ? `across ${sleepLogged.length} nights` : 'log a night'}</small>
          </li>
        </ul>
      </article>

      <div className="detail-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Last 7 days</p>
              <h2 className="section-title">Care, showing up</h2>
            </div>
            <span className="pill">{weekChecks} check-ins</span>
          </div>

          <div className="chart" role="img" aria-label="Habits completed each day over the last seven days">
            {history.map((day) => (
              <div key={day.key} className={`chart-col ${day.key === selectedDate ? 'is-today' : ''}`}>
                <div className="chart-bar-wrap">
                  <span className="chart-value">{day.count}</span>
                  <i style={{ height: `${Math.max(4, (day.count / maxCount) * 100)}%` }} />
                </div>
                <span className="chart-label">{weekday(day.date)}</span>
              </div>
            ))}
          </div>

          {weekChecks === 0 && (
            <div className="empty empty-tight">
              <b>A blank week, no judgement</b>
              <p>Check off one habit today and this chart starts filling in.</p>
              <button className="btn btn-primary" onClick={() => setPage('Habits')}>Go to habits <ArrowRight size={15} /></button>
            </div>
          )}
        </article>

        <div className="side-stack">
          <article className="panel panel-compact">
            <p className="eyebrow">This week</p>
            <h2 className="section-title">What’s working</h2>
            <p className="body-copy">
              {weekChecks === 0
                ? 'Start with the habit that feels easiest today. Momentum follows small wins.'
                : `You checked in ${weekChecks} ${weekChecks === 1 ? 'time' : 'times'} across seven days. ${completion >= 60 ? 'That is a steady rhythm worth protecting.' : 'That is a real start — one more check-in is enough for today.'}`}
            </p>
            <ul className="fact-list">
              <li><span>Water today</span><b>{litres(log.water)} L</b></li>
              <li><span>Meals logged</span><b>{log.meals.length}</b></li>
              <li><span>Movement today</span><b>{log.workouts.reduce((sum, workout) => sum + workout.minutes, 0)} min</b></li>
              <li><span>Personal focus</span><b>{profile.goal}</b></li>
            </ul>
          </article>

          <section className="coach-card coach-card-flat">
            <span className="coach-mark"><Sparkles size={18} /></span>
            <div>
              <b>Your guide</b>
              <p>{coach?.message ?? 'Choose one small, comfortable step today. That is enough.'}</p>
              <small className="coach-note">{coach?.medical_notice ?? 'General wellness information only.'}</small>
            </div>
            <button className="icon-button" aria-label="New suggestion" onClick={() => refreshCoach(focusForGoal(profile.goal))}>
              <ArrowRight size={16} />
            </button>
          </section>
        </div>
      </div>

      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Two weeks</p>
            <h2 className="section-title">Nights, and how they felt</h2>
          </div>
          <span className="pill"><Moon size={12} /> {sleepAverage ? `${sleepAverage} h avg` : 'no nights yet'}</span>
        </div>
        <div className="trend" role="img" aria-label="Hours of sleep logged over the last fourteen days">
          {sleepTrend.map((day) => (
            <div
              key={day.key}
              className="trend-col"
              title={`${shortDateLabel(day.key)}: ${day.hours ? `${day.hours} h` : 'not logged'}${day.quality ? ` · ${['Restless', 'Light', 'Okay', 'Deep', 'Rested'][day.quality - 1]}` : ''}`}
            >
              <i
                className={day.hours > 0 ? 'sleep' : 'is-empty'}
                style={{ height: `${Math.max(4, (day.hours / sleepMax) * 100)}%` }}
              />
              <span>{day.label}</span>
            </div>
          ))}
        </div>
        <p className="panel-note">Bars show hours; hover a night for the quality you noted. There is no ideal number to hit.</p>
      </article>

      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Five weeks</p>
            <h2 className="section-title">A gentler consistency</h2>
          </div>
          <span className="pill">{heatTotal} check-ins</span>
        </div>
        <div className="heatmap" role="img" aria-label="Habit check-ins for each of the last 35 days">
          {heat.map((day) => (
            <span
              key={day.key}
              className={`heat-cell level-${day.level} ${day.key === today?.key ? 'is-today' : ''}`}
              title={`${shortDateLabel(day.key)}: ${day.count} habit${day.count === 1 ? '' : 's'} checked in`}
            />
          ))}
        </div>
        <div className="heat-legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => <i key={level} className={`heat-cell level-${level}`} aria-hidden="true" />)}
          <span>More</span>
        </div>
        <p className="panel-note">Each square is one day. Blank squares are not failures — they are just space.</p>
      </article>

      <div className="two-up">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Two weeks</p>
              <h2 className="section-title">Mood, without judgement</h2>
            </div>
            <span className="pill">{moodAverage ? `${moodAverage}/5 avg` : 'No check-ins'}</span>
          </div>
          <div className="trend" role="img" aria-label="How you felt over the last fourteen days">
            {moodTrend.map((day) => (
              <div key={day.key} className="trend-col" title={`${shortDateLabel(day.key)}: ${day.mood ? MOOD_LABELS[day.mood] : 'not logged'}`}>
                <i
                  className={day.mood ? `mood-${day.mood}` : 'is-empty'}
                  style={{ height: `${day.mood ? (day.mood / 5) * 100 : 4}%` }}
                />
                <span>{day.label}</span>
              </div>
            ))}
          </div>
          <p className="panel-note">Mood is not a score. The pattern matters more than any single day.</p>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Two weeks</p>
              <h2 className="section-title">Water, day by day</h2>
            </div>
            <span className="pill"><Waves size={12} /> goal {settings.waterGoal}</span>
          </div>
          <div className="trend" role="img" aria-label="Water glasses logged over the last fourteen days">
            {waterTrend.map((day) => (
              <div key={day.key} className="trend-col" title={`${shortDateLabel(day.key)}: ${day.water} glasses`}>
                <i
                  className={day.water > 0 ? 'water' : 'is-empty'}
                  style={{ height: `${Math.max(4, (day.water / waterMax) * 100)}%` }}
                />
                <span>{day.label}</span>
              </div>
            ))}
          </div>
          <p className="panel-note">The dashed line sits at your goal, if you log it often enough to see one.</p>
        </article>
      </div>

      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Last 30 days</p>
            <h2 className="section-title">Which habits stick</h2>
          </div>
          <span className="pill">{habits.length} habits</span>
        </div>
        {habits.length === 0 ? (
          <div className="empty empty-tight"><b>No habits yet</b><p>Add one on the Habits page and it will appear here.</p></div>
        ) : (
          <ul className="rate-list rate-list-lg">
            {habitRates.map((rate) => (
              <li key={rate.name}>
                <span>{rate.name}</span>
                <div className="meter" aria-hidden="true"><i style={{ width: `${rate.percent}%` }} /></div>
                <b>{rate.percent}%</b>
                <small>{rate.done}/{rate.total} days</small>
              </li>
            ))}
          </ul>
        )}
        <p className="panel-note">The habit you check most is the one to build on — not the one you feel you should do.</p>
      </article>

      <p className="panel-note">
        <Award size={13} /> Days viewed: {countOn(selectedDate)} check-ins on {shortDateLabel(selectedDate)}.
      </p>
    </div>
  )
}
