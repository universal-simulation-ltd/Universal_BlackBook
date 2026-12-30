// Tune this app, as the phone's fourth tab (and as a page, when the contact
// form's "Customise fields" asks for it). Every option the app has lives here
// (the suite rule: no settings pages, all options in Tune this app), with the
// book's own jobs — tags, backups, the PIN, deleting everything — and the
// help and About pages under them; the account (sign in, sign out, the
// online copy) heads it — native/Account.tsx. It replaces the website's ⚙ menu, Actions
// menu and SDK dialog, none of which the phone app has.

import { useState, type ReactNode } from 'react'
import {
  ChipGroup,
  LANGUAGE_LABELS,
  offeredLanguages,
  resetWelcome,
  useGlobalPreferences,
  useLanguage,
  useRateApp,
  useResetAppDefaults,
  type ThemePref,
} from '@unisim/sdk'
import { OpensOnPreference, TodoLayoutPreference } from '../appParts'
import { NavButtonsPreference } from '../components/NavButtonsPreference'
import { AppSwitchesPreference } from '../components/AppSwitchesPreference'
import { FormFieldsPreference } from '../components/FormFieldsPreference'
import { MatrixNamesPreference } from '../components/MatrixNamesPreference'
import { TabOrderPreference } from '../components/TabOrderPreference'
import { Page } from './layers'
import { useLockStore } from '../stores/lockStore'
import { usePanelStore, type Panel } from '../stores/panelStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useThemeStore } from '../stores/themeStore'
import { AccountGroup } from './Account'
import { PickChip } from '../components/SuiteChips'
import { fieldInput, fieldWrap } from '../components/ui'
import { OpenSourceNote } from '../components/OpenSourceNote'
import { Credit } from './Credit'
import { useT, type Key } from '../i18n'
import { IconChevron } from './icons'
import { useNativeNav } from './nav'

type Language = ReturnType<typeof offeredLanguages>[number]

/**
 * The languages BlackBook offers: Tune's list and the welcome card's, so the
 * two always agree. The SDK's offered ones (no Indonesian, which is Ergo's).
 */
export const APP_LANGUAGES: readonly Language[] = offeredLanguages()

/**
 * Choose a language the way Tune does: this app's own once the suite's
 * preferences are split, else the suite's (clearing any app override). The
 * welcome card's language line uses it too.
 */
export function useChooseLanguage(): (lang: Language | null) => void {
  const { appLanguage, setGlobalLanguage, setAppLanguage } = useLanguage()
  const { split } = useGlobalPreferences()
  return (v) => {
    if (split) setAppLanguage(v)
    else if (v) {
      setGlobalLanguage(v)
      if (appLanguage) setAppLanguage(null)
    }
  }
}

export function TuneContent() {
  const t = useT()
  const openPanel = usePanelStore((s) => s.open)
  const nav = useNativeNav()
  const locked = useLockStore((s) => s.record !== null)
  const resetSettings = useSettingsStore((s) => s.reset)
  const reset = useResetAppDefaults(resetSettings, useThemeStore)
  // The phone's store page for this app, once it has one (SDK rateApp.ts).
  const rate = useRateApp()
  const todos = useSettingsStore((s) => s.todos)
  /** Which of the editors' pages is open over Tune, if any. */
  const [sub, setSub] = useState<TuneSub | null>(null)

  const row = (panel: Panel, label: Key, opts: { value?: string; danger?: boolean } = {}) => (
    <LinkRow label={t(label)} value={opts.value} danger={opts.danger} onClick={() => openPanel(panel)} />
  )

  return (
    <>
      {/* First, because the account is what names the book at the top. */}
      <AccountGroup />

      <Group title={t('tune_look')}>
        <div className="bb-cardpad space-y-4">
          <Appearance />
          <LanguageRow />
        </div>
      </Group>

      <Group title={t('tune_this_app')}>
        {/* ⚠️ ONE RULE for what sits here and what gets a page (James,
            2026-12-12: "it's strange that some settings are not on pages and
            some are"): a setting you change with one tap (a switch, the
            colour scheme, the language) is right here; anything that is a
            list or a set of boxes (tab order, the matrix's names, the person
            form) is a row that opens its own page, like Tags and Import
            below. The app's own on/off switches, each with a long
            explanation, are filed on "Other settings" (James, 2026-12-12:
            "file the three settings away somewhere"). */}
        <LinkRow label={t('pref.tab_order')} onClick={() => setSub('tabs')} />
        {todos && <LinkRow label={t('pref.matrix_names')} onClick={() => setSub('matrix')} />}
        <LinkRow label={t('pref.form')} onClick={() => setSub('form')} />
        <LinkRow label={t('pref.other')} onClick={() => setSub('other')} />
      </Group>

      <Group title={t('tune_your_book')}>
        {row('tags', 'tune_tags')}
        {row('templates', 'tune_templates')}
        {/* Everything coming in, then everything going out (James, 2026-10-26). */}
        {row('import', 'tune_import')}
        {row('io', 'tune_backup_file')}
        {row('lock', 'tune_pin_row', { value: t(locked ? 'tune_on' : 'tune_off') })}
        {row('wipe', 'tune_delete_all', { danger: true })}
      </Group>

      <Group title={t('tune_help')}>
        <LinkRow label={t('kb_title')} onClick={() => nav.setKb(true)} />
        <LinkRow label={t('about_title')} onClick={() => nav.setAbout(true)} />
        {rate && <LinkRow label={rate.label} onClick={() => window.location.assign(rate.href)} />}
      </Group>

      <OpenSourceNote />

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          className="min-h-[44px] rounded-xl px-4 text-[15px] font-semibold text-orange-400"
          onClick={() => {
            reset()
            // The welcome card comes back once, on the next launch.
            resetWelcome()
            nav.say(t('tune_reset_done'))
          }}
        >
          {t('tune_reset')}
        </button>
      </div>
      <p className="px-6 text-center text-[13px] text-slate-500">{t('tune_reset_note')}</p>

      <Credit />
      {sub && <TuneSubPage which={sub} backLabel={t('tab_tune')} onBack={() => setSub(null)} />}
    </>
  )
}

export type TuneSub = 'tabs' | 'matrix' | 'form' | 'other'

/**
 * One of Tune's editors as its own page: Tab order (with Opens on, and the
 * To-do layout on a tablet), Matrix names, the person form's fields, or the
 * app's on/off switches (Other settings). Also
 * opened straight from the contact form's "Customise fields" and the
 * matrix's rename button (NativeApp), so those land on the editor itself.
 */
export function TuneSubPage({ which, backLabel, onBack }: { which: TuneSub; backLabel: string; onBack: () => void }) {
  const t = useT()
  const title =
    which === 'tabs' ? t('pref.tab_order') : which === 'matrix' ? t('pref.matrix_names') : which === 'form' ? t('pref.form') : t('pref.other')
  return (
    <Page title={title} backLabel={backLabel} onBack={onBack}>
      <section className="bb-group">
        <div className="bb-card bb-cardpad bb-tunepage">
          {which === 'tabs' && (
            <>
              <TabOrderPreference />
              <NavButtonsPreference />
              <OpensOnPreference />
              <TodoLayoutPreference />
            </>
          )}
          {which === 'matrix' && <MatrixNamesPreference />}
          {which === 'form' && <FormFieldsPreference />}
          {which === 'other' && <AppSwitchesPreference />}
        </div>
      </section>
    </Page>
  )
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bb-group">
      <h2>{title}</h2>
      <div className="bb-card">{children}</div>
    </section>
  )
}

export function LinkRow({
  label,
  value,
  note,
  danger = false,
  onClick,
}: {
  label: string
  value?: string
  note?: string
  danger?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className={`bb-row${danger ? ' danger' : ''}`} onClick={onClick}>
      <span className="min-w-0 flex-1">
        {label}
        {note && <span className="note">{note}</span>}
      </span>
      {value && <span className="value">{value}</span>}
      <span className="text-slate-600">
        <IconChevron />
      </span>
    </button>
  )
}

/**
 * Light · Dark · Match my device — Light until chosen (the suite rule). While
 * this person uses one app only, a choice here is the suite's own (SDK README
 * ▸ "One app: no Global Tuning"); once they use two, it is this app's override.
 */
function Appearance() {
  const t = useT()
  const pref = useThemeStore((s) => s.pref)
  const setOverride = useThemeStore((s) => s.setOverride)
  const { split, setColorScheme } = useGlobalPreferences()
  const choose = (p: ThemePref) => {
    if (split) {
      setOverride(p)
    } else {
      setColorScheme(p)
      setOverride(null)
    }
  }
  const options: { value: ThemePref; label: Key }[] = [
    { value: 'light', label: 'theme_light' },
    { value: 'dark', label: 'theme_dark' },
    { value: 'system', label: 'theme_system' },
  ]
  return (
    <div>
      <p className="mb-2 text-[15px] font-medium text-slate-100">{t('theme_label')}</p>
      {/* The suite's slanted chips, joined into one set (James, 2026-12-16). */}
      <ChipGroup join role="radiogroup" aria-label={t('theme_label')} className="flex-nowrap">
        {options.map((o) => (
          <PickChip key={o.value} role="radio" selected={pref === o.value} onClick={() => choose(o.value)} className="flex-1 justify-center">
            {t(o.label)}
          </PickChip>
        ))}
      </ChipGroup>
    </div>
  )
}

/**
 * The language, through the phone's own picker (a native `<select>` is the
 * system sheet on iOS and Android). Once the suite's preferences are split,
 * "Follow global" is the first choice, as on the website.
 */
function LanguageRow() {
  const t = useT()
  const { globalLanguage, appLanguage } = useLanguage()
  const { split } = useGlobalPreferences()
  const choose = useChooseLanguage()
  const value = split ? (appLanguage ?? '') : (appLanguage ?? globalLanguage)
  return (
    <label className="block">
      <span className="mb-2 block text-[15px] font-medium text-slate-100">{t('language_label')}</span>
      {/* The suite's slanted field, as every entry field (James, 2026-12-16). */}
      <span className={`${fieldWrap} min-h-[44px] w-full`}>
        <select
          className={`${fieldInput} appearance-none text-[16px]`}
          value={value}
        onChange={(e) => choose(e.target.value ? (e.target.value as Language) : null)}
      >
        {split && <option value="">{t('language_follow', { value: LANGUAGE_LABELS[globalLanguage] ?? globalLanguage })}</option>}
        {APP_LANGUAGES.map((code) => (
          <option key={code} value={code}>
            {LANGUAGE_LABELS[code] ?? code}
          </option>
        ))}
        </select>
        <svg aria-hidden="true" viewBox="0 0 12 12" className="pointer-events-none h-3 w-3 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 4.5 6 7.5l3-3" />
        </svg>
      </span>
    </label>
  )
}
