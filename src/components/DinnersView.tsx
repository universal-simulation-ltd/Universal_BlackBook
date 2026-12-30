import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Pair } from '@unisim/sdk'
import { ActionChip } from './SuiteChips'
import { PullBar } from './ListSearch'
import { phoneScreens } from '../native/shell'
import { useDinnerStore } from '../stores/dinnerStore'
import { DINNER_MORE, DINNER_NIGHTS, dinnerOn, menuId, nightsFrom, rotaStart, weekOf } from '../lib/dinners'
import { useT } from '../i18n'
import { tabHeading } from './ui'

/**
 * Routines ▸ View ▸ Dinners (James, 2026-12-20: "Dinners, which is planning
 * your dinners for each night of the week ... Next 10 days with option for a
 * routine menu (repeating) that provides the template for new days (some days
 * could be empty) but can still be easily changed. Allow users to schedule
 * further ahead through a button that shows cards with a more temporary look").
 *
 * A card per night from tonight, ten of them; each shows that night's own
 * dinner, else the weekly menu's for its weekday (lib/dinners.ts). Typing in
 * one changes that night only. "Plan further ahead" adds a week more, drawn
 * faded and dashed, as plans not yet near. The weekly menu sits under them.
 */
export function DinnersView({ viewPicker }: { viewPicker: ReactNode }) {
  const t = useT()
  const dinners = useDinnerStore((s) => s.dinners)
  const init = useDinnerStore((s) => s.init)
  const setNight = useDinnerStore((s) => s.setNight)
  const setMenu = useDinnerStore((s) => s.setMenu)
  const setTwoWeeks = useDinnerStore((s) => s.setTwoWeeks)
  const swapWeeks = useDinnerStore((s) => s.swapWeeks)
  const backToMenu = useDinnerStore((s) => s.backToMenu)
  const phone = phoneScreens()
  useEffect(() => {
    void init()
  }, [init])
  const today = useToday()
  const [extra, setExtra] = useState(0)
  const nights = useMemo(() => nightsFrom(today, DINNER_NIGHTS + extra), [today, extra])
  const menuEmpty = !dinners.some((d) => d.id.startsWith('menu:') && d.text)
  // A two-week menu (James, 2026-12-20: "Allow a week 1 and 2 to the routine
  // so it flicks between eg beef steak one week and tuna steak the next"):
  // the weeks take turns, this week's first.
  const twoWeeks = rotaStart(dinners) !== null
  const thisWeek = weekOf(dinners, new Date(today))
  const menuWeeks: (1 | 2)[] = twoWeeks ? (thisWeek === 1 ? [1, 2] : [2, 1]) : [1]
  const [menuOpen, setMenuOpen] = useState(menuEmpty)
  const menuBox = useRef<HTMLElement>(null)
  const openMenu = () => {
    setMenuOpen(true)
    // Once it is drawn open, so its whole height is there to go to.
    requestAnimationFrame(() => menuBox.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }

  const dayName = (at: Date, i: number) =>
    i === 0 ? t('dinner.tonight') : i === 1 ? t('dinner.tomorrow') : new Intl.DateTimeFormat(t.locale, { weekday: 'long' }).format(at)
  const dateLine = (at: Date) => new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'short' }).format(at)
  // Monday first, in the app's language.
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => ({ n: i + 1, name: new Intl.DateTimeFormat(t.locale, { weekday: 'long' }).format(new Date(2024, 0, 1 + i)) })),
    [t.locale],
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className={phone ? 'bb-h1' : tabHeading}>{t('tab_routines')}</h1>
        {!phone && <p className="text-sm text-slate-500">{t('dinner.intro')}</p>}
      </div>
      {viewPicker}
      {/* The weekly menu's way in, in the hidden bar a pull down shows (James,
          2026-12-30): it opens the menu at the foot and goes to it. */}
      <PullBar>
        <ActionChip onClick={openMenu}>
          <span aria-hidden>{'\u{1F37D}\u{FE0F}'}</span> {t('dinner.set_menu')}
        </ActionChip>
      </PullBar>

      <ul className="space-y-2">
        {nights.map((at, i) => {
          const shown = dinnerOn(dinners, at)
          const ahead = i >= DINNER_NIGHTS
          const fromMenu = !shown.own && Boolean(shown.text)
          return (
            <li
              key={at.getTime()}
              className={`rounded-2xl border p-2.5 transition-opacity focus-within:opacity-100 ${
                ahead
                  ? 'border-dashed border-slate-700 bg-slate-900/20 opacity-60'
                  : i === 0
                    ? 'border-amber-400/40 bg-amber-400/5'
                    : 'border-slate-800 bg-slate-900/40'
              }`}
            >
              <div className="flex items-baseline gap-2 px-0.5">
                <span className={`text-sm font-semibold ${i === 0 ? 'text-amber-300' : 'text-slate-200'}`}>{dayName(at, i)}</span>
                <span className="text-xs text-slate-500">{dateLine(at)}</span>
                {fromMenu && <span className="ml-auto text-[11px] text-slate-500">{twoWeeks ? t('dinner.from_week', { n: shown.week }) : t('dinner.from_menu')}</span>}
                {shown.own && shown.menu && shown.text !== shown.menu && (
                  <button
                    type="button"
                    className="ml-auto text-[11px] text-orange-300 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                    onClick={() => void backToMenu(at)}
                  >
                    {t('dinner.use_menu')}
                  </button>
                )}
              </div>
              <DinnerField
                value={shown.text}
                label={`${dayName(at, i)} ${dateLine(at)}`}
                placeholder={t('dinner.placeholder')}
                muted={fromMenu}
                onCommit={(text) => void setNight(at, text)}
              />
            </li>
          )
        })}
      </ul>
      <ActionChip onClick={() => setExtra((n) => n + DINNER_MORE)}>{t('dinner.more')}</ActionChip>

      <section ref={menuBox} className="scroll-mt-20 rounded-2xl border border-slate-800 bg-slate-900/40 p-2">
        <h2 className="px-0.5">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className="flex w-full flex-wrap items-baseline gap-x-2 rounded-lg px-1 py-0.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <svg viewBox="0 0 16 16" className={`h-3 w-3 shrink-0 self-center text-slate-500 transition-transform ${menuOpen ? 'rotate-90' : ''}`} fill="currentColor" aria-hidden>
              <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
            </svg>
            <span className="text-sm font-semibold text-slate-200">
              <span aria-hidden>{'\u{1F37D}\u{FE0F}'} </span>
              {t('dinner.menu')}
            </span>
            <span className="text-xs text-slate-500">{t('dinner.menu_sub')}</span>
          </button>
        </h2>
        {menuOpen && (
          <div className="mt-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2 px-1 pt-1">
              <Pair
                label={t('dinner.menu')}
                value={twoWeeks ? 'two' : 'one'}
                onChange={(v) => void setTwoWeeks(v === 'two')}
                options={[
                  { value: 'one', label: t('dinner.one_week') },
                  { value: 'two', label: t('dinner.two_weeks') },
                ]}
              />
              {twoWeeks && <ActionChip onClick={() => void swapWeeks()}>{t('dinner.swap')}</ActionChip>}
            </div>
            {menuWeeks.map((week, i) => (
              <div key={week}>
                {twoWeeks && (
                  <p className="px-1 text-xs font-semibold text-slate-300">
                    {t('dinner.week_n', { n: week })}
                    <span className="font-normal text-slate-500"> · {i === 0 ? t('dinner.this_week') : t('dinner.next_week')}</span>
                  </p>
                )}
                <ul className="divide-y divide-slate-800/70">
                  {weekdays.map((d) => (
                    <li key={d.n} className="flex items-center gap-2 px-1 py-1">
                      <span className="w-24 shrink-0 text-sm text-slate-400">{d.name}</span>
                      <DinnerField
                        value={dinners.find((x) => x.id === menuId(d.n, week))?.text ?? ''}
                        label={twoWeeks ? `${t('dinner.week_n', { n: week })}: ${d.name}` : `${t('dinner.menu')}: ${d.name}`}
                        placeholder={t('dinner.menu_empty')}
                        onCommit={(text) => void setMenu(d.n, text, week)}
                        bare
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/**
 * One dinner's line: typed into freely, kept when you leave it or press
 * Return. `muted`: it shows the menu's dinner, not one of its own.
 */
function DinnerField({ value, label, placeholder, muted = false, bare = false, onCommit }: {
  value: string
  label: string
  placeholder: string
  muted?: boolean
  bare?: boolean
  onCommit: (text: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!editing) setDraft(value)
  }, [value, editing])
  const commit = () => {
    setEditing(false)
    if (draft.trim() !== value.trim()) onCommit(draft)
  }
  // ⚠️ A box can go while it is still being typed in, with no blur: another
  // tab, the View chip, the menu folded, the app sent to the back with the
  // keyboard up (iOS keeps a box focused when a button is tapped). What was
  // typed is kept then too.
  const live = useRef({ draft, value, editing, onCommit })
  live.current = { draft, value, editing, onCommit }
  useEffect(() => {
    const flush = () => {
      const { draft: d, value: v, editing: e, onCommit: save } = live.current
      if (e && d.trim() !== v.trim()) {
        live.current.value = d
        save(d)
      }
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [])
  return (
    <input
      type="text"
      value={draft}
      aria-label={label}
      placeholder={placeholder}
      enterKeyHint="done"
      maxLength={300}
      onFocus={() => setEditing(true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') {
          setDraft(value)
          setEditing(false)
          ;(e.target as HTMLInputElement).blur()
        }
      }}
      className={`w-full min-w-0 rounded-lg bg-transparent px-1 py-1.5 text-base text-slate-100 placeholder:text-slate-600 focus:bg-slate-800/60 focus:outline-none sm:text-sm ${
        bare ? '' : 'mt-0.5'
      } ${muted && !editing ? 'italic text-slate-400' : ''}`}
    />
  )
}

/** Local midnight today, moving on at midnight and when the app comes back to the front. */
function useToday(): number {
  const read = () => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }
  const [today, setToday] = useState(read)
  useEffect(() => {
    const tick = () => setToday(read())
    const id = window.setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return today
}
