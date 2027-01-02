import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Pair } from '@unisim/sdk'
import { ActionChip } from './SuiteChips'
import { actionSwipe, removeSwipe, SwipeGroup, SwipeItem, UndoBar, useUndo } from './SwipeActions'
import { opaqueTint, Tick } from './TodoView'
import { copyText } from '../lib/clipboard'
import { newId } from '../lib/id'
import { usePhoneKit } from '../native/kit'
import { useNativeNav } from '../native/nav'
import { PullBar } from './ListSearch'
import { phoneScreens } from '../native/shell'
import { useDinnerStore, type Cleared } from '../stores/dinnerStore'
import { DINNER_LIMITS, DINNER_MORE, DINNER_NIGHTS, dinnerOn, dinnersText, mealOf, mealsOf, menuId, nightId, nightsFrom, rotaStart, sameMeal, shoppingList, shoppingText, weekOf, withOneMeal, type Meal, type OneMeal } from '../lib/dinners'
import { useT } from '../i18n'
import { tabHeading } from './ui'

/**
 * Routines ▸ View ▸ Meals, called Dinners until 2027-01-02 (James, 2026-12-20: "Dinners, which is planning
 * your dinners for each night of the week ... Next 10 days with option for a
 * routine menu (repeating) that provides the template for new days (some days
 * could be empty) but can still be easily changed. Allow users to schedule
 * further ahead through a button that shows cards with a more temporary look").
 *
 * A card per night from tonight, ten of them; each shows that night's own
 * dinner, else the weekly menu's for its weekday (lib/dinners.ts). Typing in
 * one changes that night only. "Plan further ahead" adds a week more, drawn
 * faded and dashed, as plans not yet near. The shopping list (everything
 * marked to buy on the nights shown, James 2027-01-02) and the weekly menu sit
 * under them.
 *
 * A day, or a menu day, with something on it swipes (James, 2027-01-02): left
 * to Clear it, with Undo, and right to add another meal to it. On the website
 * both are buttons on the day.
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
  const setGot = useDinnerStore((s) => s.setGot)
  const clearDay = useDinnerStore((s) => s.clearDay)
  const clearMenu = useDinnerStore((s) => s.clearMenu)
  const putBack = useDinnerStore((s) => s.putBack)
  const undo = useUndo<Cleared & { name: string }>((x) => putBack(x))
  // The day whose box for another meal is open.
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const phone = phoneScreens()
  useEffect(() => {
    void init()
  }, [init])
  const today = useToday()
  const [extra, setExtra] = useState(0)
  const nights = useMemo(() => nightsFrom(today, DINNER_NIGHTS + extra), [today, extra])
  const shopping = useMemo(() => shoppingList(dinners, nights), [dinners, nights])
  const toBuy = shopping.filter((x) => !x.got).length
  const menuEmpty = !dinners.some((d) => d.id.startsWith('menu:') && d.text)
  // A two-week menu (James, 2026-12-20: "Allow a week 1 and 2 to the routine
  // so it flicks between eg beef steak one week and tuna steak the next"):
  // the weeks take turns, this week's first.
  const twoWeeks = rotaStart(dinners) !== null
  const thisWeek = weekOf(dinners, new Date(today))
  const menuWeeks: (1 | 2)[] = twoWeeks ? (thisWeek === 1 ? [1, 2] : [2, 1]) : [1]
  const [menuOpen, setMenuOpen] = useState(menuEmpty)
  const menuBox = useRef<HTMLElement>(null)
  const shopBox = useRef<HTMLElement>(null)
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

  // A day and a date: "Tonight" would be wrong by the time it is read.
  const chatDay = (at: Date) => new Intl.DateTimeFormat(t.locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(at)
  // Each change starts from what is kept now, not what was last drawn: leaving
  // a box saves it in the same tap that presses the next button.
  const changeNight = (at: Date) => (change: (m: Meal) => Meal) => void setNight(at, change(dinnerOn(useDinnerStore.getState().dinners, at).meal))
  const changeMenu = (weekday: number, week: 1 | 2) => (change: (m: Meal) => Meal) =>
    void setMenu(weekday, change(mealOf(useDinnerStore.getState().dinners.find((d) => d.id === menuId(weekday, week)))), week)

  const clear = (name: string, run: () => Promise<Cleared>) => {
    // A box being typed in is kept first, so leaving it later cannot bring the day back.
    ;(document.activeElement as HTMLElement | null)?.blur()
    setAddingTo(null)
    void run().then((was) => undo.deleted({ ...was, name }))
  }
  /** What a day can do once there is something on it: its swipes, and the same as buttons. */
  const dayActions = (key: string, name: string, meal: Meal, run: () => Promise<Cleared>) => {
    if (!meal.text) return null
    const room = (meal.more?.length ?? 0) < DINNER_LIMITS.more
    // Mounted and focused inside the tap, so iOS raises the keyboard.
    const add = { text: t('dinner.add_meal'), label: t('dinner.add_meal_to', { day: name }), onClick: () => flushSync(() => setAddingTo(key)) }
    const wipe = { text: t('c.clear'), label: t('dinner.clear_day', { day: name }), onClick: () => clear(name, run) }
    return {
      left: room ? actionSwipe('add', add.text, add.label, add.onClick) : undefined,
      right: removeSwipe('leave', wipe.text, wipe.label, wipe.onClick),
      list: room ? [add, wipe] : [wipe],
    }
  }
  const dayButtons = (actions: ReturnType<typeof dayActions>) =>
    !phone &&
    actions?.list.map((a) => (
      <button key={a.label} type="button" aria-label={a.label} title={a.label} onClick={a.onClick} className={dayButton}>
        {a.text}
      </button>
    ))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={phone ? 'bb-h1' : tabHeading}>{t('tab_routines')}</h1>
          {!phone && <p className="text-sm text-slate-500">{t('dinner.intro')}</p>}
        </div>
        <div className="u-chips" data-u-density="regular">
          {/* The list is under ten nights of cards: a way straight to it. */}
          {toBuy > 0 && (
            <ActionChip aria-label={`${t('dinner.shopping')}: ${t.plural('dinner.to_buy', toBuy)}`} title={t('dinner.shopping')} onClick={() => shopBox.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
              <span aria-hidden>{'\u{1F6D2}'}</span> {toBuy}
            </ActionChip>
          )}
          <CopyChip label={t('dinner.copy')} text={() => dinnersText(dinners, nights, t('routine.view_dinners'), chatDay)} />
        </div>
      </div>
      {viewPicker}
      {/* The weekly menu's way in, in the hidden bar a pull down shows (James,
          2026-12-30): it opens the menu at the foot and goes to it. */}
      <PullBar>
        <ActionChip onClick={openMenu}>
          <span aria-hidden>{'\u{1F37D}\u{FE0F}'}</span> {t('dinner.set_menu')}
        </ActionChip>
      </PullBar>

      <SwipeGroup>
      {/* Solid behind the tinted cards, or a swiped day's button shows through. */}
      <ul className="bb-solidfront space-y-2" style={{ '--bb-front': 'var(--color-slate-950)', '--bb-front-r': '1rem' } as CSSProperties}>
        {nights.map((at, i) => {
          const shown = dinnerOn(dinners, at)
          const ahead = i >= DINNER_NIGHTS
          const fromMenu = !shown.own && Boolean(shown.text)
          const key = nightId(at)
          const name = `${dayName(at, i)} ${dateLine(at)}`
          const actions = dayActions(key, name, shown.meal, () => clearDay(at))
          return (
            <li key={key}>
            <SwipeItem id={key} left={actions?.left} right={actions?.right} focus={phone ? actions?.list : undefined}>
            <div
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
                <span className="ml-auto flex items-baseline gap-3">
                {fromMenu && <span className="text-[11px] text-slate-500">{twoWeeks ? t('dinner.from_week', { n: shown.week }) : t('dinner.from_menu')}</span>}
                {shown.own && shown.menu && !sameMeal(shown.meal, shown.menuMeal) && (
                  <button
                    type="button"
                    className="text-[11px] text-orange-300 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                    onClick={() => void backToMenu(at)}
                  >
                    {t('dinner.use_menu')}
                  </button>
                )}
                {dayButtons(actions)}
                </span>
              </div>
              <DayMeals
                day={shown.meal}
                label={name}
                placeholder={t('dinner.placeholder')}
                muted={fromMenu}
                adding={addingTo === key}
                onAdded={() => setAddingTo(null)}
                onChange={changeNight(at)}
              />
            </div>
            </SwipeItem>
            </li>
          )
        })}
      </ul>
      </SwipeGroup>
      <ActionChip onClick={() => setExtra((n) => n + DINNER_MORE)}>{t('dinner.more')}</ActionChip>

      <section ref={shopBox} aria-labelledby="bb-shopping" className="scroll-mt-20 rounded-2xl border border-slate-800 bg-slate-900/40 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h2 id="bb-shopping" className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-slate-200">
            <span>
              <span aria-hidden>{'\u{1F6D2}'} </span>
              {t('dinner.shopping')}
            </span>
            {shopping.length > 0 && (
              <span className="text-xs font-normal text-slate-500">{toBuy ? t.plural('dinner.to_buy', toBuy) : t('dinner.all_bought')}</span>
            )}
          </h2>
          {toBuy > 0 && <CopyChip label={t('dinner.copy_list')} text={() => shoppingText(shopping, t('dinner.shopping'))} />}
        </div>
        {shopping.length === 0 ? (
          <p className="px-0.5 pt-1.5 text-sm text-slate-500">{t('dinner.shopping_empty')}</p>
        ) : (
          <ul className="mt-1">
            {/* What is bought goes to the foot, still there to untick. */}
            {[...shopping].sort((a, b) => Number(a.got) - Number(b.got)).map((x) => (
              <li key={x.key}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={x.got}
                  onClick={() => void setGot(x.nights, x.key, !x.got)}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left hover:bg-slate-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                >
                  <Tick on={x.got} />
                  <span className={`min-w-0 flex-1 break-words text-sm ${x.got ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{x.text}</span>
                  <span className="shrink-0 text-xs text-slate-500">
                    {x.nights.map((at) => new Intl.DateTimeFormat(t.locale, x.nights.length > 1 ? { weekday: 'short' } : { weekday: 'short', day: 'numeric' }).format(at)).join(', ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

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
            <SwipeGroup>
            {menuWeeks.map((week, i) => (
              <div key={week}>
                {twoWeeks && (
                  <p className="px-1 text-xs font-semibold text-slate-300">
                    {t('dinner.week_n', { n: week })}
                    <span className="font-normal text-slate-500"> · {i === 0 ? t('dinner.this_week') : t('dinner.next_week')}</span>
                  </p>
                )}
                <ul className="bb-solidfront divide-y divide-slate-800/70" style={{ '--bb-front': opaqueTint('bg-slate-900/40') } as CSSProperties}>
                  {weekdays.map((d) => {
                    const meal = mealOf(dinners.find((x) => x.id === menuId(d.n, week)))
                    const name = twoWeeks ? `${t('dinner.week_n', { n: week })}: ${d.name}` : `${t('dinner.menu')}: ${d.name}`
                    const key = menuId(d.n, week)
                    const actions = dayActions(key, name, meal, () => clearMenu(d.n, week))
                    return (
                      <li key={d.n}>
                        <SwipeItem id={key} left={actions?.left} right={actions?.right} focus={phone ? actions?.list : undefined}>
                          <div className="flex items-start gap-2 px-1 py-1">
                            <span className="w-24 shrink-0 pt-2 text-sm text-slate-400">
                              {d.name}
                              <span className="flex gap-3">{dayButtons(actions)}</span>
                            </span>
                            <DayMeals
                              day={meal}
                              label={name}
                              placeholder={t('dinner.menu_empty')}
                              adding={addingTo === key}
                              onAdded={() => setAddingTo(null)}
                              onChange={changeMenu(d.n, week)}
                              bare
                            />
                          </div>
                        </SwipeItem>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
            </SwipeGroup>
          </div>
        )}
      </section>
      {undo.item && <UndoBar title="" text={t('dinner.cleared', { day: undo.item.name })} undo={undo} />}
    </div>
  )
}

/** Copies what `text` makes, and says so: on the chip, or the phone's own line. */
function CopyChip({ label, text }: { label: string; text: () => string }) {
  const t = useT()
  const kit = usePhoneKit()
  const say = useNativeNav((s) => s.say)
  const [said, setSaid] = useState<string | null>(null)
  useEffect(() => {
    if (!said) return
    const id = setTimeout(() => setSaid(null), 2000)
    return () => clearTimeout(id)
  }, [said])
  return (
    <ActionChip
      onClick={() => {
        const value = text()
        const tell = (m: string) => (kit ? say(m) : setSaid(m))
        if (!value) return tell(t('dinner.copy_none'))
        void copyText(value).then((ok) => tell(ok ? t('notes.copied') : t('export.copy_failed')))
      }}
    >
      <span aria-hidden>{'\u{1F4CB}'}</span> <span role="status">{said ?? label}</span>
    </ActionChip>
  )
}

const dayButton =
  'text-[11px] font-normal text-slate-500 underline-offset-2 hover:text-orange-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'

/** A day's meals, one under the other, and the box another is typed into. */
function DayMeals({ day, label, placeholder, muted, bare, adding, onAdded, onChange }: {
  day: Meal
  label: string
  placeholder: string
  muted?: boolean
  bare?: boolean
  adding: boolean
  onAdded: () => void
  onChange: (change: (m: Meal) => Meal) => void
}) {
  const t = useT()
  const meals = mealsOf(day)
  return (
    <div className="min-w-0 flex-1">
      {(meals.length ? meals : [day]).map((m: OneMeal & { id?: string }, i) => (
        <div key={m.id ?? 'first'} className={i > 0 ? 'mt-1 border-t border-slate-800/70 pt-1' : ''}>
          <MealFields
            meal={m}
            label={i > 0 ? `${label}, ${i + 1}` : label}
            placeholder={placeholder}
            muted={muted}
            bare={bare}
            onChange={(change) => onChange((d) => withOneMeal(d, m.id, change))}
          />
        </div>
      ))}
      {adding && (
        <div className="mt-1 border-t border-slate-800/70 pt-1">
          <AddItemLine
            once
            label={t('dinner.add_meal_to', { day: label })}
            placeholder={t('dinner.meal_placeholder')}
            onAdd={(text) => onChange((d) => (d.text ? { ...d, more: [...(d.more ?? []), { id: newId(), text }] } : { text }))}
            onClose={onAdded}
          />
        </div>
      )}
    </div>
  )
}

/**
 * A dinner and what goes with it (James, 2027-01-02): the dinner's line, a
 * line for each thing with it, and a button to add one. 🛒 at a line's end
 * marks it to buy. A line rubbed out goes.
 */
function MealFields({ meal, label, placeholder, muted = false, bare = false, onChange }: {
  meal: OneMeal
  label: string
  placeholder: string
  muted?: boolean
  bare?: boolean
  onChange: (change: (m: OneMeal) => OneMeal) => void
}) {
  const t = useT()
  const [adding, setAdding] = useState(false)
  const items = meal.items ?? []
  // Another name is another thing to buy, so what was bought no longer is.
  const named = <T extends { text: string; buy?: true; got?: true }>(x: T, text: string): T => ({ ...x, text, got: undefined })
  const bought = <T extends { buy?: true; got?: true }>(x: T): T => ({ ...x, buy: x.buy ? undefined : true, got: undefined })
  return (
    <div className="min-w-0 flex-1">
      <div className={`flex items-center gap-1 ${bare ? '' : 'mt-0.5'}`}>
        <DinnerField value={meal.text} label={label} placeholder={placeholder} muted={muted} onCommit={(text) => onChange((m) => named(m, text))} />
        {meal.text && <BuyButton name={meal.text} on={Boolean(meal.buy)} onClick={() => onChange(bought)} />}
      </div>
      {meal.text && (
        <>
          {items.length > 0 && (
            <ul className="ml-2 border-l border-slate-800 pl-1.5">
              {items.map((x) => (
                <li key={x.id} className="flex items-center gap-1">
                  <DinnerField
                    value={x.text}
                    label={t('dinner.with', { name: meal.text })}
                    placeholder={t('dinner.item_placeholder')}
                    muted={muted}
                    small
                    onCommit={(text) => onChange((m) => ({ ...m, items: m.items?.map((i) => (i.id === x.id ? named(i, text) : i)) }))}
                  />
                  <button
                    type="button"
                    aria-label={t('dinner.remove_item', { name: x.text })}
                    title={t('dinner.remove_item', { name: x.text })}
                    onClick={() => onChange((m) => ({ ...m, items: m.items?.filter((i) => i.id !== x.id) }))}
                    className={`${lineButton} text-slate-500 hover:text-slate-200`}
                  >
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                      <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
                    </svg>
                  </button>
                  <BuyButton name={x.text} on={Boolean(x.buy)} onClick={() => onChange((m) => ({ ...m, items: m.items?.map((i) => (i.id === x.id ? bought(i) : i)) }))} />
                </li>
              ))}
            </ul>
          )}
          {adding ? (
            <AddItemLine
              label={t('dinner.with', { name: meal.text })}
              placeholder={t('dinner.item_placeholder')}
              onAdd={(text) => onChange((m) => ({ ...m, items: [...(m.items ?? []), { id: newId(), text }] }))}
              onClose={() => setAdding(false)}
            />
          ) : (
            items.length < DINNER_LIMITS.items && (
              <button
                type="button"
                aria-label={t('dinner.add_item_to', { name: meal.text })}
                // Mounted and focused inside the tap, so iOS raises the keyboard.
                onClick={() => flushSync(() => setAdding(true))}
                className="min-h-[32px] rounded-lg px-1 text-xs text-slate-500 hover:text-orange-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                + {t('dinner.add_item')}
              </button>
            )
          )}
        </>
      )}
    </div>
  )
}

const lineButton = 'my-0.5 flex h-8 w-9 shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'

/** 🛒 at the end of a line: on the shopping list, or not. */
function BuyButton({ name, on, onClick }: { name: string; on: boolean; onClick: () => void }) {
  const t = useT()
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t('dinner.buy', { name })}
      title={t('dinner.buy', { name })}
      onClick={onClick}
      className={`${lineButton} text-base transition ${on ? 'bg-orange-500/15 ring-1 ring-inset ring-orange-500/50' : 'opacity-40 grayscale hover:opacity-100'}`}
    >
      <span aria-hidden>{'\u{1F6D2}'}</span>
    </button>
  )
}

/**
 * The box a new thing is typed into: Return adds it and waits for the next
 * (`once`: adds it and closes, for a meal), leaving it adds and closes.
 */
function AddItemLine({ label, placeholder, once = false, onAdd, onClose }: { label: string; placeholder: string; once?: boolean; onAdd: (text: string) => void; onClose: () => void }) {
  const box = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  useLayoutEffect(() => box.current?.focus(), [])
  // As DinnerField: what was typed is kept when the box goes with no blur.
  const live = useRef({ text, onAdd })
  live.current = { text, onAdd }
  const add = () => {
    const value = live.current.text.trim()
    live.current.text = ''
    setText('')
    if (value) live.current.onAdd(value)
  }
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') add()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      add()
    }
  }, [])
  return (
    <div className={once ? '' : 'ml-2 border-l border-slate-800 pl-1.5'}>
      <input
        ref={box}
        type="text"
        value={text}
        aria-label={label}
        placeholder={placeholder}
        enterKeyHint={once ? 'done' : 'next'}
        maxLength={DINNER_LIMITS.text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          add()
          onClose()
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') {
            if (text.trim()) add()
            if (once || !text.trim()) onClose()
          }
          if (e.key === 'Escape') {
            live.current.text = ''
            onClose()
          }
        }}
        className={`${lineInput} text-base sm:text-sm`}
      />
    </div>
  )
}

const lineInput = 'w-full min-w-0 rounded-lg bg-transparent px-1 py-1.5 text-slate-100 placeholder:text-slate-600 focus:bg-slate-800/60 focus:outline-none'

/**
 * One dinner's line: typed into freely, kept when you leave it or press
 * Return. `muted`: it shows the menu's dinner, not one of its own.
 */
function DinnerField({ value, label, placeholder, muted = false, small = false, onCommit }: {
  value: string
  label: string
  placeholder: string
  muted?: boolean
  /** Something with a dinner: a softer line than the dinner's own. */
  small?: boolean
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
      maxLength={DINNER_LIMITS.text}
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
      className={`${lineInput} text-base sm:text-sm ${small ? 'py-1 text-slate-300' : ''} ${muted && !editing ? 'italic text-slate-400' : ''}`}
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
