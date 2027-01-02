import { useMemo, useState, type ReactNode } from 'react'
import { actionSwipe, deleteSwipe, SwipeGroup, SwipeItem, UndoBar, useUndo } from './SwipeActions'
import { AddTyped, ListSearch } from './ListSearch'
import { RoutineForm, RoutineRow, useNow } from './RoutinesView'
import { ActionChip } from './SuiteChips'
import { phoneScreens } from '../native/shell'
import { isDone, type Routine } from '../lib/routines'
import { readSchedule, timeOf, timeText, weekdayName, weekPlan, type DayPlan } from '../lib/schedule'
import { dinnerOn, isoWeekday, mealsOf, mondayOf, nightKey } from '../lib/dinners'
import { useRoutineStore } from '../stores/routineStore'
import { useDinnerStore } from '../stores/dinnerStore'
import { useTodoStore } from '../stores/todoStore'
import { useGoTab } from '../stores/searchStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useT } from '../i18n'
import { BtnKey, btnPrimary, PlusIcon, tabHeading } from './ui'

/**
 * Routines ▸ View ▸ Schedule (James, 2026-12-30; lib/schedule.ts): a week, a
 * card a day. Each has the routines on that weekday by time, the to-dos due
 * and the dinner planned. Type "Monday 10am Woking rhyme time" in the bar at
 * the top and it is on Monday at 10. Seven columns where there is the room, a
 * card under a card on a phone.
 */
export function ScheduleView({ viewPicker }: { viewPicker: ReactNode }) {
  const t = useT()
  const routines = useRoutineStore((s) => s.routines)
  const editing = useRoutineStore((s) => s.editing)
  const edit = useRoutineStore((s) => s.edit)
  const add = useRoutineStore((s) => s.add)
  const setDone = useRoutineStore((s) => s.setDone)
  const remove = useRoutineStore((s) => s.remove)
  const restore = useRoutineStore((s) => s.restore)
  const dinners = useDinnerStore((s) => s.dinners)
  const todos = useTodoStore((s) => s.todos)
  const viewTodo = useTodoStore((s) => s.view)
  const todosOn = useSettingsStore((s) => s.todos)
  const now = useNow()
  const web = !phoneScreens()
  const today = nightKey(new Date(now))
  /** Weeks from this one. */
  const [ahead, setAhead] = useState(0)
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const typed = useMemo(() => readSchedule(query, t.locale), [query, t.locale])
  const undo = useUndo<Routine[]>(async (xs) => restore(xs))

  const week = useMemo(() => {
    const m = mondayOf(new Date(now))
    return weekPlan(new Date(m.getFullYear(), m.getMonth(), m.getDate() + ahead * 7), routines, todosOn ? todos : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the day, not the minute
  }, [today, ahead, routines, todos, todosOn])

  // What was typed: straight onto its day; with no day or time in it, the
  // form, its name filled in, to pick them.
  const addTyped = (text: string) => {
    if (!text.trim()) return
    const x = readSchedule(text, t.locale)
    if (x) void add(x.title, x.every, undefined, { on: x.on, at: x.at })
    else edit('new', 'week', { title: text.trim() })
    setQuery('')
  }

  const short = new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'short' })
  const range = `${short.format(week[0].date)} – ${short.format(week[6].date)}`

  const day = ({ date, key, routines: list, todos: due }: DayPlan) => {
    const n = isoWeekday(date)
    const isToday = key === today
    // Typing finds as well as adds; words that read as a day and time only add.
    const seek = typed ? '' : q
    const shown = list.filter((r) => r.title.toLowerCase().includes(seek))
    const dueShown = due.filter((x) => x.title.toLowerCase().includes(seek))
    const dinner = mealsOf(dinnerOn(dinners, date).meal).map((m) => m.text).join(', ')
    const dinnerShown = dinner && dinner.toLowerCase().includes(seek) ? dinner : ''
    const name = weekdayName(n, t.locale, 'long')
    return (
      <section
        key={key}
        aria-label={`${name} ${short.format(date)}`}
        className={`bb-solidfront min-w-0 rounded-2xl border p-2 ${isToday ? 'border-amber-400/40 bg-amber-400/5' : 'border-slate-800 bg-slate-900/40'} ${key < today ? 'opacity-60' : ''}`}
      >
        <h2 className="flex items-center gap-x-2 px-1">
          <span className={`text-sm font-semibold ${isToday ? 'text-amber-300' : 'text-slate-200'}`}>{name}</span>
          <span className="whitespace-nowrap text-xs text-slate-500">{isToday ? t('routine.today') : short.format(date)}</span>
          <button
            type="button"
            onClick={() => edit('new', 'week', { on: n })}
            aria-label={`${t('c.add_new')}: ${name}`}
            title={t('c.add_new')}
            className="-my-1 -mr-1 ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:text-orange-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </h2>
        {shown.length > 0 && (
          <ul>
            {shown.map((r) => {
              const title = r.title || t('c.untitled')
              // A tick is for the week (or the day, or the month) on now, so only there.
              const live = r.every === 'day' ? isToday : r.every === 'month' ? key.slice(0, 7) === today.slice(0, 7) : ahead === 0
              const done = live && isDone(r, now)
              const at = timeOf(r)
              return (
                <li key={r.id}>
                  <SwipeItem
                    id={`${key}:${r.id}`}
                    name={title}
                    noHold
                    left={
                      live
                        ? done
                          ? actionSwipe('undone', t('todo.not_done'), t('todo.mark_undone', { title }), () => void setDone([r.id], false))
                          : actionSwipe('done', t('todo.mark_done_short'), t('todo.mark_done', { title }), () => void setDone([r.id], true))
                        : undefined
                    }
                    right={deleteSwipe(title, () => {
                      undo.deleted([r])
                      void remove([r.id])
                    })}
                  >
                    <RoutineRow
                      title={title}
                      time={at && timeText(at, t.locale)}
                      done={done}
                      onTick={live ? () => void setDone([r.id], !done) : undefined}
                      onOpen={() => edit(r.id)}
                    />
                  </SwipeItem>
                </li>
              )
            })}
          </ul>
        )}
        {dueShown.map((x) => (
          <button
            key={x.id}
            type="button"
            // Its page is the To-do tab's, so that tab opens under it.
            onClick={() => {
              useGoTab.getState().go('todos')
              viewTodo(x.id)
            }}
            className="flex w-full gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-slate-300 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <span aria-hidden>☐</span>
            <span className="sr-only">{t('tab_todos')}: </span>
            <span className="min-w-0 break-words">{x.title || t('c.untitled')}</span>
          </button>
        ))}
        {dinnerShown && (
          <p className="flex gap-2 px-3 py-1.5 text-sm text-slate-400">
            <span aria-hidden>{'\u{1F37D}\u{FE0F}'}</span>
            <span className="sr-only">{t('routine.view_dinners')}: </span>
            <span className="min-w-0 break-words">{dinnerShown}</span>
          </p>
        )}
      </section>
    )
  }

  const step = (by: number, label: string, path: string) => (
    <button
      type="button"
      onClick={() => setAhead((n) => n + by)}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
    >
      <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className={web ? tabHeading : 'bb-h1'}>{t('tab_routines')}</h1>
        {web && (
          <button type="button" className={btnPrimary} onClick={() => edit('new', 'week')}>
            <BtnKey>
              <PlusIcon />
            </BtnKey>
            {t('c.add_new')}
          </button>
        )}
      </div>
      {viewPicker}
      <ListSearch value={query} onChange={setQuery} label={t('sched.search')} onEnter={() => addTyped(query)} />
      {typed ? (
        // What it was read as, before it is added.
        <button
          type="button"
          onClick={() => addTyped(query)}
          className="flex w-full flex-wrap items-baseline gap-x-2 rounded-xl border border-dashed border-slate-700 px-4 py-3 text-left text-sm transition-colors hover:border-orange-500/60 hover:bg-orange-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
        >
          <span aria-hidden className="text-lg leading-none text-orange-400">＋</span>
          <span className="font-semibold text-slate-100">{typed.title}</span>
          <span className="text-slate-400">
            {[typed.on ? weekdayName(typed.on, t.locale, 'long') : t('routine.daily'), typed.at && timeText(typed.at, t.locale)].filter(Boolean).join(' · ')}
          </span>
        </button>
      ) : (
        <AddTyped text={query} onAdd={addTyped} />
      )}

      <div className="flex items-center gap-1">
        {step(-1, t('sched.prev'), 'm15 5-7 7 7 7')}
        <p aria-live="polite" className="min-w-0 text-sm font-semibold tabular-nums text-slate-200">{range}</p>
        {step(1, t('sched.next'), 'm9 5 7 7-7 7')}
        {ahead !== 0 && <ActionChip onClick={() => setAhead(0)}>{t('routine.week')}</ActionChip>}
      </div>

      <SwipeGroup>
        <div className="grid gap-2 xl:grid-cols-7">{week.map(day)}</div>
      </SwipeGroup>

      {undo.item && <UndoBar title={undo.item[0].title} undo={undo} />}
      {editing && (
        <RoutineForm
          key={editing}
          id={editing}
          onDelete={(r) => {
            undo.deleted([r])
            void remove([r.id])
          }}
        />
      )}
    </div>
  )
}
