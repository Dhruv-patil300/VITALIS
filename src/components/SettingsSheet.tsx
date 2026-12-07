import { useEffect, useRef, useState } from 'react'
import { Bell, Download, ShieldCheck, Upload, X } from 'lucide-react'
import type { Settings } from '../types'
import { useWellness } from '../lib/wellness'
import { useFocusTrap } from '../lib/useFocusTrap'

export function SettingsSheet() {
  const {
    settingsOpen, closeSettings, settings, saveSettings,
    exportData, importData, enableNotifications, toast,
  } = useWellness()
  const [draft, setDraft] = useState<Settings>(settings)
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLElement | null>(null)
  const fileInput = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (settingsOpen) setDraft(settings)
  }, [settingsOpen, settings])

  useFocusTrap(settingsOpen, dialog, closeSettings)

  if (!settingsOpen) return null

  const set = (patch: Partial<Settings>) => setDraft((current) => ({ ...current, ...patch }))

  const askNotifications = async () => {
    const result = await enableNotifications()
    if (result === 'granted') {
      set({ notifications: true })
      toast('Reminders are enabled')
    } else if (result === 'denied') {
      toast('Notifications were not granted — browser settings can change that')
    } else {
      toast('Notifications are not available in this browser')
    }
  }

  const restore = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      await importData(file)
      closeSettings()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That backup could not be restored')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) closeSettings() }}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title" ref={dialog}>
        <button className="icon-button modal-close" onClick={closeSettings} aria-label="Close settings">
          <X size={18} />
        </button>

        <p className="eyebrow">Your space, your rules</p>
        <h2 id="settings-title">Settings</h2>
        <p className="modal-lede">Goals, a reminder, and a backup you can keep. Everything stays on this device and your local API.</p>

        <div className="settings-group">
          <p className="eyebrow">Daily goals</p>
          <div className="field-row">
            <label className="field">
              <span>Water goal (glasses)</span>
              <input
                type="number"
                min={1}
                max={24}
                value={draft.waterGoal}
                onChange={(event) => set({ waterGoal: Number(event.target.value) || 1 })}
              />
            </label>
            <label className="field">
              <span>Movement today (min)</span>
              <input
                type="number"
                min={1}
                max={600}
                value={draft.movementGoal}
                onChange={(event) => set({ movementGoal: Number(event.target.value) || 1 })}
              />
            </label>
          </div>
          <label className="field">
            <span>Movement this week (min)</span>
            <input
              type="number"
              min={1}
              max={3000}
              value={draft.weeklyMovementGoal}
              onChange={(event) => set({ weeklyMovementGoal: Number(event.target.value) || 1 })}
            />
          </label>
        </div>

        <div className="settings-group">
          <p className="eyebrow">A softer nudge</p>
          <div className="field-row">
            <label className="field">
              <span>Reminder time</span>
              <input
                type="time"
                value={draft.reminderTime}
                onChange={(event) => set({ reminderTime: event.target.value || '20:00' })}
              />
            </label>
            <div className="field">
              <span>Reminders</span>
              <button type="button" className="btn btn-ghost" onClick={() => void askNotifications()}>
                <Bell size={15} /> {draft.notifications ? 'Reminders on' : 'Enable reminders'}
              </button>
            </div>
          </div>
          <p className="panel-note">
            <ShieldCheck size={14} /> Reminders appear while the app is open or installed, on this device only.
          </p>
        </div>

        <div className="settings-group">
          <p className="eyebrow">Your data</p>
          <div className="settings-data">
            <button className="btn btn-ghost" onClick={exportData}>
              <Download size={15} /> Download backup
            </button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Upload size={15} /> {busy ? 'Restoring…' : 'Restore backup'}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={(event) => {
                void restore(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </div>
          <p className="panel-note">A restore replaces the entries on this device and in the local API.</p>
        </div>

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={closeSettings}>Cancel</button>
          <button className="btn btn-primary" onClick={() => { saveSettings(draft); closeSettings() }}>Save settings</button>
        </div>
      </section>
    </div>
  )
}
