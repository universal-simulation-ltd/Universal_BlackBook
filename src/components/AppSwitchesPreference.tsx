import { useState } from 'react'
import { useSettingsStore } from '../stores/settingsStore'
import { askForLocation } from './currentLocation'
import { askForMotion } from '../lib/shake'
import { Switch } from '@unisim/sdk'
import { useT } from '../i18n'
import { phoneScreens } from '../native/shell'
import { askForNotifications } from '../native/notify'

/**
 * BlackBook's own switches in Tune this app (the website's dialog and the
 * phone's Tune screen draw the same rows, appParts → PREFERENCE_ROWS). Which
 * tabs show is not here: the eye on each row of Tab order shows and hides
 * them (TabOrderPreference, James, 2026-11-20). Every switch starts off, and
 * sits on the right of its words, as the phones' own settings do.
 *
 * ⚠️ The website's dialog is themed from the bar's `theme` ("dark" here) with
 * inline styles, but these rows are our markup, so they carry their own dark
 * classes.
 */
export function AppSwitchesPreference() {
  const t = useT()
  const todos = useSettingsStore((s) => s.todos)
  const set = useSettingsStore((s) => s.set)
  const notifyDetails = useSettingsStore((s) => s.notifyDetails)
  const fillLocation = useSettingsStore((s) => s.fillLocation)
  const [locationRefused, setLocationRefused] = useState(false)
  const shakeClear = useSettingsStore((s) => s.shakeClear)
  const prepareTomorrow = useSettingsStore((s) => s.prepareTomorrow)
  const [motionRefused, setMotionRefused] = useState(false)
  const todoDigest = useSettingsStore((s) => s.todoDigest)
  const todoDigestAt = useSettingsStore((s) => s.todoDigestAt)
  const [notifyRefused, setNotifyRefused] = useState(false)
  const birthdayNotify = useSettingsStore((s) => s.birthdayNotify)
  const birthdayNotifyAt = useSettingsStore((s) => s.birthdayNotifyAt)
  const [birthdayRefused, setBirthdayRefused] = useState(false)

  return (
    <>
    {/* Asks for the device's position the moment it is ticked (and only
        then); a refusal unticks it again and says why. */}
    <label className="flex items-start gap-3 py-1.5 text-sm text-slate-200">
      <Switch
        className="order-last mt-0.5"
        checked={fillLocation}
        onChange={(on) => {
          setLocationRefused(false)
          set({ fillLocation: on })
          if (on)
            void askForLocation().then((ok) => {
              if (!ok) {
                set({ fillLocation: false })
                setLocationRefused(true)
              }
            })
        }}
      />
      <span className="flex-1">
        {t('pref.fill_location')}
        <span className="mt-0.5 block text-xs text-slate-400">{t('pref.fill_location_note')}</span>
        {locationRefused && <span className="mt-0.5 block text-xs text-rose-300">{t('pref.fill_location_refused')}</span>}
      </span>
    </label>
    {/* Phone notifications are the phone app's: the website shows due
        reminders inside the app, where nothing is on a lock screen. */}
    {phoneScreens() && (
      <label className="flex items-start gap-3 py-1.5 text-sm text-slate-200">
        <Switch className="order-last mt-0.5" checked={notifyDetails} onChange={(on) => set({ notifyDetails: on })} />
        <span className="flex-1">
          {t('pref.notify_details')}
          <span className="mt-0.5 block text-xs text-slate-400">{t('pref.notify_details_note')}</span>
        </span>
      </label>
    )}
    {/* The To-do tab's Today block (in Order by ▸ Deadline) turning to tomorrow (2026-12-14). */}
    {todos && (
      <label className="flex items-start gap-3 py-1.5 text-sm text-slate-200">
        <Switch className="order-last mt-0.5" checked={prepareTomorrow} onChange={(on) => set({ prepareTomorrow: on })} />
        <span className="flex-1">
          {t('pref.prepare_tomorrow')}
          <span className="mt-0.5 block text-xs text-slate-400">{t('pref.prepare_tomorrow_note')}</span>
        </span>
      </label>
    )}
    {/* The daily to-do notification (2026-12-15), the phone app's. Asks for
        notifications inside the tap that turns it on; a refusal unticks it. */}
    {phoneScreens() && todos && (
      <div className="py-1.5 text-sm text-slate-200">
        <label className="flex items-start gap-3">
          <Switch
            className="order-last mt-0.5"
            checked={todoDigest}
            onChange={(on) => {
              setNotifyRefused(false)
              set({ todoDigest: on })
              if (on)
                void askForNotifications().then((ok) => {
                  if (!ok) {
                    set({ todoDigest: false })
                    setNotifyRefused(true)
                  }
                })
            }}
          />
          <span className="flex-1">
            {t('pref.todo_digest')}
            <span className="mt-0.5 block text-xs text-slate-400">{t('pref.todo_digest_note')}</span>
            {notifyRefused && <span className="mt-0.5 block text-xs text-rose-300">{t('pref.todo_digest_refused')}</span>}
          </span>
        </label>
        {todoDigest && (
          <label className="mt-2 flex items-center gap-3 text-xs text-slate-400">
            <span className="flex-1">{t('pref.todo_digest_time')}</span>
            <input
              type="time"
              value={todoDigestAt}
              onChange={(e) => e.target.value && set({ todoDigestAt: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            />
          </label>
        )}
      </div>
    )}
    {/* A notification on each birthday, the phone app's (lib/birthdayAlerts.ts). */}
    {phoneScreens() && (
      <div className="py-1.5 text-sm text-slate-200">
        <label className="flex items-start gap-3">
          <Switch
            className="order-last mt-0.5"
            checked={birthdayNotify}
            onChange={(on) => {
              setBirthdayRefused(false)
              set({ birthdayNotify: on })
              if (on)
                void askForNotifications().then((ok) => {
                  if (!ok) {
                    set({ birthdayNotify: false })
                    setBirthdayRefused(true)
                  }
                })
            }}
          />
          <span className="flex-1">
            {t('pref.birthday_notify')}
            <span className="mt-0.5 block text-xs text-slate-400">{t('pref.birthday_notify_note')}</span>
            {birthdayRefused && <span className="mt-0.5 block text-xs text-rose-300">{t('pref.todo_digest_refused')}</span>}
          </span>
        </label>
        {birthdayNotify && (
          <label className="mt-2 flex items-center gap-3 text-xs text-slate-400">
            <span className="flex-1">{t('pref.todo_digest_time')}</span>
            <input
              type="time"
              value={birthdayNotifyAt}
              onChange={(e) => e.target.value && set({ birthdayNotifyAt: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            />
          </label>
        )}
      </div>
    )}
    {/* A phone's alone: shake on the To-do tab to clear the done ones. iOS
        asks for motion here, inside the tap that turns it on. */}
    {phoneScreens() && todos && (
      <label className="flex items-start gap-3 py-1.5 text-sm text-slate-200">
        <Switch
        className="order-last mt-0.5"
        checked={shakeClear}
        onChange={(on) => {
            setMotionRefused(false)
            set({ shakeClear: on })
            if (on)
              void askForMotion().then((ok) => {
                if (!ok) {
                  set({ shakeClear: false })
                  setMotionRefused(true)
                }
              })
          }}
        />
        <span className="flex-1">
          {t('pref.shake_clear')}
          <span className="mt-0.5 block text-xs text-slate-400">{t('pref.shake_clear_note')}</span>
          {motionRefused && <span className="mt-0.5 block text-xs text-rose-300">{t('pref.shake_clear_refused')}</span>}
        </span>
      </label>
    )}
    </>
  )
}
