import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent } from 'react'
import { actionSwipe, deleteSwipe, quietSwipe, SelectBar, SwipeGroup, SwipeItem, UndoBar, useHoldSelect, useUndo } from './SwipeActions'
import { useListDrag } from './useListDrag'
import { Modal } from './Modal'
import { ChipGroup, revealInRowSoon, useScrollHint } from '@unisim/sdk'
import { PickChip } from './SuiteChips'
import { opaqueTint, Tick, useStrike } from './TodoView'
import { AddTyped, ListSearch, openListSearch } from './ListSearch'
import { FoldAllButton } from './TodoView'
import { usePhoneKit } from '../native/kit'
import { phoneScreens } from '../native/shell'
import { daysLeft, dueMonth, isDone, isOverdue, compareDeadlines, compareRoutines, periodEnd, PERIODS, shownIn, type Period, type Routine } from '../lib/routines'
import { ROUTINE_DONE_PREFIX, ROUTINE_FOLD_PREFIX, routineFoldId, setFolds, useFolds } from '../lib/folds'
import { useRoutineStore } from '../stores/routineStore'
import { OrderPicker } from './OrderPicker'
import { useOrder } from './useOrder'
import { DinnersView } from './DinnersView'
import { ScheduleView } from './ScheduleView'
import { dateOf, dateText, dayOf, timeOf, timeText, weekdayName } from '../lib/schedule'
import { isoWeekday } from '../lib/dinners'
import { useT, type Key } from '../i18n'
import { btnDanger, BtnKey, btnPrimary, fieldInput, fieldWrap, label, PlusIcon, tabHeading } from './ui'

/** Each period's block: its emoji and colours, the To-do tab's Today block's way. */
const LOOK: Record<Period, { emoji: string; box: string; text: string }> = {
  day: { emoji: '\u{2600}\u{FE0F}', box: 'border-amber-400/40 bg-amber-400/5', text: 'text-amber-300' },
  week: { emoji: '\u{1F4C6}', box: 'border-sky-500/40 bg-sky-500/5', text: 'text-sky-300' },
  month: { emoji: '\u{1F5D3}\u{FE0F}', box: 'border-violet-500/40 bg-violet-500/5', text: 'text-violet-300' },
  year: { emoji: '\u{1F4C5}', box: 'border-pink-500/40 bg-pink-500/5', text: 'text-pink-300' },
  once: { emoji: '\u{1F4CC}', box: 'border-slate-700 bg-slate-900/40', text: 'text-slate-300' },
}
/**
 * The Overdue block at the top (James, 2026-12-16: "a 🚨 Overdue section at
 * the top which contains any tasks not done within the time frame today,
 * month etc. Only show the group if there's tasks overdue though").
 */
const OVERDUE_LOOK = { emoji: '\u{1F6A8}', box: 'border-rose-500/40 bg-rose-500/5', text: 'text-rose-300' }
const OVERDUE_FOLD = ROUTINE_FOLD_PREFIX + 'overdue'
/** A block whose routines are all ticked off, and not just empty: a sunny green. */
const CHEER_BOX = 'border-emerald-400/60 bg-emerald-400/10'
const NAME: Record<Period, Key> = { day: 'routine.today', week: 'routine.week', month: 'routine.month', year: 'routine.year', once: 'routine.once' }
const EVERY: Record<Period, Key> = { day: 'routine.daily', week: 'routine.weekly', month: 'routine.monthly', year: 'routine.yearly', once: 'routine.once' }

/** A month's name (1 to 12) in the app's language: `long` "January", `short` "Jan". */
function monthName(locale: string, month: number, width: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(locale, { month: width }).format(new Date(2000, month - 1, 15))
}
/** A yearly routine's deadline is close: its last month or less. */
const DUE_SOON_DAYS = 31
/** The search's chips: the repeating ones. Return, or Add, makes a one-off. */
const REPEATS = PERIODS.filter((p) => p !== 'once')

/**
 * Now, kept fresh: every minute, and as the app comes back to the front, so
 * the list moves on to a new day, week or month while it is open.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [])
  return now
}

/**
 * The Routines tab (James, 2026-12-15): what you have committed to doing
 * every day, every week and every month, and which of them are still to do
 * today, this week and this month. A block per period, in the To-do tab's
 * block look: the ones still to do, then (folded) the ones done, and a line
 * to add another. Tick one and it is done until its period ends, then it is
 * to do again by itself (lib/routines.ts). Tap one to change it; swipe right
 * for Done, left to delete (with Undo); hold to select.
 */
export function RoutinesView() {
  const t = useT()
  // ⚠️ VIEW (James, 2026-12-20: "for the Routines tab, I'd like a View chip at
  // the bottom, and then View by Commitments, which is what we have at the
  // moment, and then Dinners"): To-do's Order by row, so a double tap makes
  // one the default; on the phone it floats at the foot of the screen.
  const state = useOrder<RoutineView>('routines-view', 'commitments', ROUTINE_VIEWS)
  useEffect(() => {
    useRoutineStore.setState({ view: state.order })
  }, [state.order])
  const picker = (
    <OrderPicker
      id="routines-view"
      label={t('routine.view')}
      options={[
        { id: 'commitments', label: t('routine.view_commitments') },
        { id: 'schedule', label: t('routine.view_schedule') },
        { id: 'dinners', label: t('routine.view_dinners') },
      ]}
      state={state}
    />
  )
  if (state.order === 'schedule') return <ScheduleView viewPicker={picker} />
  return state.order === 'dinners' ? <DinnersView viewPicker={picker} /> : <CommitmentsView viewPicker={picker} />
}

type RoutineView = 'commitments' | 'schedule' | 'dinners'
const ROUTINE_VIEWS = ['commitments', 'schedule', 'dinners'] as const

function CommitmentsView({ viewPicker }: { viewPicker: ReactNode }) {
  const t = useT()
  const routines = useRoutineStore((s) => s.routines)
  const editing = useRoutineStore((s) => s.editing)
  const edit = useRoutineStore((s) => s.edit)
  const add = useRoutineStore((s) => s.add)
  const setDone = useRoutineStore((s) => s.setDone)
  const patch = useRoutineStore((s) => s.patch)
  const remove = useRoutineStore((s) => s.remove)
  const restore = useRoutineStore((s) => s.restore)
  const kit = usePhoneKit()
  const web = !phoneScreens()
  const now = useNow()
  const folds = useFolds()

  const undo = useUndo<Routine[]>(async (xs) => restore(xs))
  // The phone's strike-through swipe ticks one off, with Undo, as To-do's does.
  const doneUndo = useUndo<Routine>((x) => setDone([x.id], false))
  const strikeDone = (x: Routine) => {
    doneUndo.deleted(x)
    void setDone([x.id], true)
  }
  // The search at the top (James, 2026-12-15: "pull down to have the quick
  // add and then choose whether it's daily, weekly, monthly, like you would
  // in the matrix"): it finds routines, and what is typed is added with
  // Return as a one-off (the matrix's Uncategorised), or straight into a
  // period from the chips under it.
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const addTyped = (text: string, every: Period = 'once') => {
    if (!text.trim()) return
    void add(text, every)
    setQuery('')
  }
  const removeWithUndo = (xs: Routine[]) => {
    if (!xs.length) return
    undo.deleted(xs)
    void remove(xs.map((x) => x.id))
  }

  // Overdue ones move up into their own block, daily first, and out of their
  // period's; ticked, one is done for this period and drops back down.
  const { blocks, overdue } = useMemo(() => {
    const found = routines.filter((r) => !q || r.title.toLowerCase().includes(q))
    const late = found.filter((r) => isOverdue(r, now))
    return {
      overdue: late.sort((a, b) => PERIODS.indexOf(a.every) - PERIODS.indexOf(b.every) || compareRoutines(a, b)),
      blocks: PERIODS.map((every) => {
        const mine = found.filter((r) => r.every === every)
        // A yearly one still to do moves down as its deadline nears: its month
        // in This month, its last week in This week, its last day in Today
        // (shownIn). A monthly one with a date does the same. Done, each is in
        // its own period's done list.
        return {
          every,
          // Deadlines first, the soonest first (James's accounts by the end of January); then the rest as added.
          open: found
            .filter((r) => shownIn(r, now) === every && !isDone(r, now) && !late.includes(r))
            .sort((a, b) => compareDeadlines(a, b, now)),
          /** Still to do this period, but shown up in Overdue. */
          late: late.filter((r) => r.every === every).length,
          done: mine.filter((r) => isDone(r, now)).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
        }
      }),
    }
  }, [routines, now, q])
  // The blocks on show that can fold, for To-do's Collapse all beside the
  // search (James, 2026-12-17): the same tests the blocks below draw by.
  const foldCats = [
    ...(overdue.length ? [OVERDUE_FOLD] : []),
    ...blocks
      .filter((b) => {
        const empty = b.open.length + b.late + b.done.length === 0
        if (empty && (b.every === 'once' || q)) return false
        return !(b.open.length === 0 && b.done.length === 0 && b.late > 0)
      })
      .map((b) => routineFoldId(b.every, b.open.length > 0)),
  ]
  // Open all opens only blocks with something still to do (James,
  // 2026-12-18); the overdue block always has.
  const openableCats = foldCats.filter((id) => id === OVERDUE_FOLD || blocks.some((b) => b.open.length > 0 && routineFoldId(b.every, true) === id))
  // Hold to select (the phone's rule): the rows on show, in the order shown.
  const shownIds = [...(folds.has(OVERDUE_FOLD) ? [] : overdue.map((r) => r.id)), ...blocks.flatMap((b) => {
    if (folds.has(routineFoldId(b.every, b.open.length > 0))) return []
    return [...b.open, ...(folds.has(ROUTINE_DONE_PREFIX + b.every) ? [] : b.done)].map((r) => r.id)
  })]
  const sel = useHoldSelect(shownIds, Boolean(kit))
  const byId = new Map(routines.map((r) => [r.id, r]))

  // Hold and drag a routine into another block to change how often (James,
  // 2026-12-15: "tap and drag the items between the different categories
  // instead of activating the select"). The hold only lifts; Select is a
  // swipe left. On the website the grip at the row's end drags with the mouse.
  const BLOCK_DROP = 'routine-block:'
  const { drag, dragStart, gripDown } = useListDrag(
    'routine',
    (id, target) => {
      const every = target.startsWith(BLOCK_DROP) ? (target.slice(BLOCK_DROP.length) as Period) : useRoutineStore.getState().routines.find((r) => r.id === target)?.every
      const r = useRoutineStore.getState().routines.find((x) => x.id === id)
      if (r && every && r.every !== every) void patch(id, { every })
    },
    undefined,
    (x, y) => {
      for (const el of document.querySelectorAll<HTMLElement>('[data-routine-block]')) {
        const b = el.getBoundingClientRect()
        if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return { id: BLOCK_DROP + el.dataset.routineBlock, after: true }
      }
      return null
    },
  )
  // The block a lifted routine would land in, lit while it is over it.
  const overBlock = drag?.target ? (drag.target.id.startsWith(BLOCK_DROP) ? drag.target.id.slice(BLOCK_DROP.length) : byId.get(drag.target.id)?.every) : undefined

  /** `tagged`: in Overdue, which mixes periods, it says how often. */
  const row = (r: Routine, tagged = false) => {
    const done = isDone(r, now)
    const title = r.title || t('c.untitled')
    // A yearly one says when it's due ("By end of January"), and the days
    // left once that's its last month; in Overdue, how often as well.
    const yearly = r.every === 'year'
    const left = yearly && !done ? daysLeft('year', now, r.due) : 0
    const due = yearly
      ? [t('routine.by_end', { month: monthName(t.locale, dueMonth(r.due), 'long') }), ...(left > 0 && left <= DUE_SOON_DAYS && !tagged ? [t.plural('routine.days_left', left)] : [])].join(' · ')
      : ''
    // Its day and time, on the Schedule (lib/schedule.ts): "Mon 10:00".
    const day = dayOf(r)
    const at = timeOf(r)
    const date = dateOf(r)
    const when = [day && weekdayName(day, t.locale, 'short'), date && t('routine.on_date', { day: dateText(date, t.locale) }), at && timeText(at, t.locale)].filter(Boolean).join(' ')
    const tag = tagged
      ? { text: [t(EVERY[r.every]), ...(due ? [due] : []), ...(when ? [when] : [])].join(' · '), className: LOOK[r.every].text }
      : yearly
        ? { text: due, className: left > 0 && left <= DUE_SOON_DAYS ? 'text-amber-300' : LOOK.year.text }
        : when
          ? // A date coming up this week is lit, as a yearly deadline is.
            { text: when, className: date && !done && shownIn(r, now) !== 'month' ? 'text-amber-300' : LOOK[r.every].text }
          : undefined
    return (
      <li
        key={r.id}
        data-routine={r.id}
        className="relative"
        style={drag?.id === r.id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, zIndex: 40 } : undefined}
      >
        <SwipeItem
          id={r.id}
          name={title}
          select={kit ? sel : undefined}
          noHold
          // On the phone a swipe right strikes an open one through (RoutineRow);
          // a done one swipes right for Not done.
          left={
            done
              ? actionSwipe('undone', t('todo.not_done'), t('todo.mark_undone', { title }), () => void setDone([r.id], false))
              : web
                ? actionSwipe('done', t('todo.mark_done_short'), t('todo.mark_done', { title }), () => void setDone([r.id], true))
                : undefined
          }
          right={[
            deleteSwipe(title, () => removeWithUndo([r])),
            ...(kit ? [quietSwipe('select', t('nsel.select'), t('nsel.select_label', { title }), () => sel.start(r.id))] : []),
          ]}
          focus={[{ label: t('todo.delete_label', { title }), onClick: () => removeWithUndo([r]) }]}
        >
          <RoutineRow
            title={title}
            done={done}
            onTick={() => void setDone([r.id], !done)}
            onOpen={() => edit(r.id)}
            onStrike={!web && !done && !sel.selecting ? () => strikeDone(r) : undefined}
            lifted={drag?.id === r.id}
            onHold={sel.selecting ? undefined : dragStart(r.id)}
            onGripDown={web ? gripDown(r.id) : undefined}
            tag={tag}
          />
        </SwipeItem>
      </li>
    )
  }

  // The moment a block's last routine is ticked off, its confetti bursts
  // once; opening the tab on blocks already done only shows the sun.
  const [burst, setBurst] = useState<Period | null>(null)
  const openBefore = useRef<Partial<Record<Period, number>>>({})
  useEffect(() => {
    for (const b of blocks) {
      const left = b.open.length + b.late
      if (left === 0 && b.done.length > 0 && (openBefore.current[b.every] ?? 0) > 0) setBurst(b.every)
      openBefore.current[b.every] = left
    }
  }, [blocks])
  useEffect(() => {
    if (!burst) return
    const id = window.setTimeout(() => setBurst(null), 1400)
    return () => window.clearTimeout(id)
  }, [burst])

  const block = ({ every, open, late, done }: (typeof blocks)[number]) => {
    const lk = LOOK[every]
    const name = t(NAME[every])
    // Open to start only with routines to do in it (James, 2026-12-17).
    const fold = routineFoldId(every, open.length > 0)
    const shut = folds.has(fold)
    const doneFold = ROUTINE_DONE_PREFIX + every
    const doneShut = folds.has(doneFold)
    const left = every === 'week' || every === 'month' ? daysLeft(every, now) : 0
    const empty = open.length + late + done.length === 0
    // Still to do this period, its overdue ones (up in Overdue) included.
    const toDo = open.length + late
    // One-offs, like the matrix's Uncategorised, show only when there are
    // some, or while a routine is lifted, to be dropped in.
    if (every === 'once' && empty && !drag) return null
    // Searching shows the results only (James, 2026-12-15): no empty blocks.
    if (q && empty && !drag) return null
    // All ticked off, not just empty (James, 2026-12-15: "change the style of
    // the card to celebrate that … quite jolly"): green, with a pixel sun.
    const cheer = !empty && toDo === 0
    const box = cheer ? CHEER_BOX : lk.box
    // Nothing to open when all its routines are overdue (James, 2026-12-17:
    // "there shouldn't be a > if there's no items in the list (only overdue
    // ones which are shown in overdue section)"): the header is plain words,
    // with no arrow and no fold.
    const foldable = !(open.length === 0 && done.length === 0 && late > 0)
    const headClass = 'flex w-full flex-wrap items-baseline gap-x-2 rounded-lg px-1 py-0.5 text-left'
    const headWrap = (inner: ReactNode) =>
      foldable ? (
        <button
          type="button"
          onClick={() => setFolds([fold], !shut)}
          aria-expanded={!shut}
          className={`${headClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
        >
          {inner}
        </button>
      ) : (
        <div className={headClass}>{inner}</div>
      )
    return (
      <section
        key={every}
        aria-label={name}
        data-routine-block={every}
        className={`bb-solidfront rounded-2xl border p-2 transition-colors duration-500 ${web ? 'lg:pl-8' : ''} ${box} ${drag && overBlock === every ? 'ring-2 ring-orange-400' : ''}`}
        style={{ '--bb-front': opaqueTint(box) } as CSSProperties}
      >
        <h2 className="px-0.5 pb-1">
          {headWrap(
            <>
            {foldable && (
              <svg viewBox="0 0 16 16" className={`h-3 w-3 shrink-0 self-center text-slate-500 transition-transform ${shut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
              </svg>
            )}
            <span className={`text-sm font-semibold ${lk.text}`}>
              <span aria-hidden>{lk.emoji} </span>
              {name}
            </span>
            {left > 0 && <span className="text-xs text-slate-500">{t.plural('routine.days_left', left)}</span>}
            {/* Only while Today has something of its own to do: not once they're
                all done (James, 2026-12-15: nothing left to race), not when it's
                empty, and not when all it has is overdue, which sit up in Overdue
                (James, 2026-12-17). */}
            {every === 'day' && open.length > 0 && <UntilMidnight />}
            {!empty && (
              <span className={`ml-auto inline-flex items-center gap-1.5 self-center text-xs tabular-nums ${toDo ? 'text-slate-400' : 'font-semibold text-emerald-300'}`}>
                {cheer && <PixelSun burst={burst === every} />}
                {/* Its overdue ones are up in Overdue: said in red, not counted as here. */}
                {open.length > 0 && t.plural('routine.to_do', open.length)}
                {open.length > 0 && late > 0 && <span aria-hidden>·</span>}
                {late > 0 && <span className={OVERDUE_LOOK.text}>{t.plural('routine.overdue', late)}</span>}
                {!toDo && t('routine.all_done')}
              </span>
            )}
            </>,
          )}
        </h2>
        {foldable && !shut && (
          <>
            {open.length > 0 && <ul>{open.map((r) => row(r))}</ul>}
            {done.length > 0 && (
              <div className={open.length ? 'mt-1' : ''}>
                <button
                  type="button"
                  onClick={() => setFolds([doneFold], !doneShut)}
                  aria-expanded={!doneShut}
                  className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-slate-500 transition-colors hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                >
                  <svg viewBox="0 0 16 16" className={`h-3 w-3 transition-transform ${doneShut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                    <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
                  </svg>
                  <span className="tabular-nums">{t('todo.done_count', { count: done.length })}</span>
                </button>
                {!doneShut && <ul>{done.map((r) => row(r))}</ul>}
              </div>
            )}
            {/* An empty block has a +, which opens the search to type into
                (the To-do matrix's way); a block with routines needs none. */}
            {empty && !q && (
              <button
                type="button"
                onClick={openListSearch}
                aria-label={`${t('c.add_new')}: ${name}`}
                title={t('c.add_new')}
                className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl border border-dashed border-slate-700 transition-colors hover:border-solid hover:border-orange-500 hover:bg-slate-800/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${lk.text}`}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            )}
          </>
        )}
      </section>
    )
  }

  // Not a place to drop a lifted routine: it holds what is late, whatever its period.
  const overdueBlock = () => {
    if (!overdue.length) return null
    const shut = folds.has(OVERDUE_FOLD)
    const name = t('todo.overdue_box')
    return (
      <section
        key="overdue"
        aria-label={name}
        className={`bb-solidfront rounded-2xl border p-2 ${web ? 'lg:pl-8' : ''} ${OVERDUE_LOOK.box}`}
        style={{ '--bb-front': opaqueTint(OVERDUE_LOOK.box) } as CSSProperties}
      >
        <h2 className="px-0.5 pb-1">
          <button
            type="button"
            onClick={() => setFolds([OVERDUE_FOLD], !shut)}
            aria-expanded={!shut}
            className="flex w-full flex-wrap items-baseline gap-x-2 rounded-lg px-1 py-0.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <svg viewBox="0 0 16 16" className={`h-3 w-3 shrink-0 self-center text-slate-500 transition-transform ${shut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
              <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
            </svg>
            <span className={`text-sm font-semibold ${OVERDUE_LOOK.text}`}>
              <span aria-hidden>{OVERDUE_LOOK.emoji} </span>
              {name}
            </span>
            <span className="ml-auto self-center text-xs tabular-nums text-slate-400">{t.plural('routine.to_do', overdue.length)}</span>
          </button>
        </h2>
        {!shut && <ul>{overdue.map((r) => row(r, true))}</ul>}
      </section>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={phoneScreens() ? 'bb-h1' : tabHeading}>{t('tab_routines')}</h1>
          {!phoneScreens() && <p className="text-sm text-slate-500">{t('routine.intro')}</p>}
        </div>
        {/* In the phone app the top bar's + does this, and Collapse all sits
            beside the search (ListSearch's aside), as on To-do. */}
        {!phoneScreens() && (
          <div className="flex items-center gap-2">
            <FoldAllButton cats={foldCats} openCats={openableCats} groups={[]} noDefault />
            <button type="button" className={btnPrimary} onClick={() => edit('new', 'day')}>
              <BtnKey>
                <PlusIcon />
              </BtnKey>
              {t('c.add_new')}
            </button>
          </div>
        )}
      </div>

      {viewPicker}

      <ListSearch
        value={query}
        onChange={setQuery}
        label={t('routine.search')}
        onEnter={() => addTyped(query)}
        aside={<FoldAllButton cats={foldCats} openCats={openableCats} groups={[]} noDefault />}
      />
      <AddTyped text={query} onAdd={(text) => addTyped(text)} />
      {query.trim() && (
        // "+ Every week": straight into that block (James, 2026-12-15), with a
        // line under them to keep them apart from the results.
        <div className="-mt-2 border-b border-slate-800 pb-5">
        <p className="mb-1.5 text-xs font-medium text-slate-400">{t('routine.add_into')}</p>
        <div role="group" aria-label={t('routine.add_into')} className="grid max-w-md grid-cols-2 gap-1.5 sm:grid-cols-4">
          {REPEATS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => addTyped(query, p)}
              aria-label={t('todo.add_into', { title: query.trim(), box: t(EVERY[p]) })}
              className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:brightness-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${LOOK[p].box} ${LOOK[p].text}`}
            >
              <span aria-hidden className="text-base font-semibold leading-none">+</span>
              <span className="truncate">{t(EVERY[p])}</span>
            </button>
          ))}
        </div>
        </div>
      )}

      {kit && (
        <SelectBar
          select={sel}
          total={shownIds.length}
          actions={[
            { label: t('todo.mark_done_short'), onClick: (ids) => void setDone(ids, true) },
            { label: t('todo.not_done'), onClick: (ids) => void setDone(ids, false) },
            { label: t('c.delete'), danger: true, onClick: (ids) => removeWithUndo(ids.map((id) => byId.get(id)).filter((r): r is Routine => Boolean(r))) },
          ]}
        />
      )}

      <SwipeGroup>
        <div className="space-y-3">
          {overdueBlock()}
          {blocks.map(block)}
        </div>
      </SwipeGroup>

      {doneUndo.item && !undo.item && (
        <UndoBar title="" text={t('todo.struck', { title: doneUndo.item.title || t('c.untitled') })} undo={doneUndo} />
      )}
      {undo.item && (
        <UndoBar
          title={undo.item.length === 1 ? undo.item[0].title : ''}
          text={undo.item.length === 1 ? undefined : t.plural('sel.deleted', undo.item.length)}
          undo={undo}
        />
      )}

      {editing && <RoutineForm key={editing} id={editing} onDelete={(r) => removeWithUndo([r])} />}
    </div>
  )
}

/** Where each confetti pixel flies to, and its colour. */
const CONFETTI: [number, number, string][] = [
  [-34, -20, '#fbbf24'], [-18, -34, '#38bdf8'], [2, -38, '#a78bfa'], [22, -30, '#34d399'],
  [36, -12, '#fb923c'], [-38, 4, '#38bdf8'], [34, 10, '#fbbf24'], [-22, 18, '#f472b6'],
]

/**
 * A small pixel-art sun for a block that's all done: its straight and slanted
 * rays twinkle in turn, in steps, the way old pixel games do. `burst`: the
 * last one was just ticked off, so a ring of confetti pixels pops out once.
 * Still when the phone asks for less motion (index.css).
 */
function PixelSun({ burst }: { burst: boolean }) {
  // A 13 by 13 grid: the disc in the middle, rays on the four sides and corners.
  const disc = [[5, 4, 3, 1], [4, 5, 5, 3], [5, 8, 3, 1]]
  const straight = [[6, 0, 1, 2], [6, 11, 1, 2], [0, 6, 2, 1], [11, 6, 2, 1]]
  const slanted = [[2, 2, 1, 1], [10, 2, 1, 1], [2, 10, 1, 1], [10, 10, 1, 1], [1, 1, 1, 1], [11, 1, 1, 1], [1, 11, 1, 1], [11, 11, 1, 1]]
  const rects = (rs: number[][]) => rs.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} />)
  return (
    <span aria-hidden className="relative inline-flex h-5 w-5 items-center justify-center">
      {/* Fixed golds, not theme classes: the light theme darkens amber to brown. */}
      <svg viewBox="0 0 13 13" className="h-5 w-5" shapeRendering="crispEdges">
        <g fill="#fbbf24">{rects(disc)}</g>
        <g fill="#f59e0b" className="bb-ray-a">{rects(straight)}</g>
        <g fill="#fcd34d" className="bb-ray-b">{rects(slanted)}</g>
      </svg>
      {burst &&
        CONFETTI.map(([dx, dy, c], i) => (
          <span key={i} className="bb-confetti absolute left-1/2 top-1/2 h-1.5 w-1.5" style={{ background: c, '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${i * 25}ms` } as CSSProperties} />
        ))}
    </span>
  )
}

/**
 * Today's time left, counting down to midnight each second (James,
 * 2026-12-15: "X hours left and counting down until midnight. Also put the
 * minutes and the seconds"). Its own tick, so only this line redraws.
 */
function UntilMidnight() {
  const t = useT()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const left = Math.max(0, Math.floor((periodEnd('day', now) - now) / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  return (
    <span className="text-xs tabular-nums text-slate-500" role="timer" aria-live="off">
      {t('routine.time_left', { h: String(Math.floor(left / 3600)), m: two(Math.floor(left / 60) % 60), s: two(left % 60) })}
    </span>
  )
}

/**
 * One routine's line: its tick box and its name, which opens it. On the phone
 * there is no box to see (VoiceOver still has it): a swipe right along the
 * name strikes it through and ticks it off, as on the To-do tab (useStrike).
 */
export function RoutineRow({
  title,
  time,
  done,
  onTick,
  onOpen,
  onStrike,
  lifted,
  onHold,
  onGripDown,
  tag,
}: {
  title: string
  /** The Schedule's: its time, before its name. */
  time?: string
  done: boolean
  /** A small label after the name: how often, in that period's colour. */
  tag?: { text: string; className: string }
  /** Absent: another week's, nothing to tick yet. */
  onTick?: () => void
  onOpen: () => void
  onStrike?: () => void
  /** Being dragged: drawn raised. */
  lifted?: boolean
  /** A touch's start, for the hold that lifts it (useListDrag). */
  onHold?: (e: ReactTouchEvent) => void
  /** The website's grip, to drag it with the mouse. */
  onGripDown?: (e: ReactPointerEvent) => void
}) {
  const t = useT()
  const strike = useStrike(onStrike)
  const noTick = phoneScreens()
  return (
    <div
      className={`bb-todo relative flex items-center gap-1 rounded-lg ${done ? 'opacity-60' : ''} ${lifted ? 'bg-slate-900 shadow-2xl ring-1 ring-orange-400' : ''} ${onGripDown ? 'pr-8' : ''}`}
      onTouchStart={(e) => {
        strike.start(e)
        onHold?.(e)
      }}
      onTouchMove={strike.move}
      onTouchEnd={strike.end}
      onTouchCancel={strike.cancel}
    >
      {onTick && (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? t('todo.mark_undone', { title }) : t('todo.mark_done', { title })}
          onClick={onTick}
          className={noTick ? 'sr-only' : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'}
        >
          <Tick on={done} />
        </button>
      )}
      <button
        type="button"
        onClick={onOpen}
        className={`min-w-0 flex-1 rounded-lg py-2.5 pr-2 ${noTick || !onTick ? 'pl-3' : ''} text-left text-[15px] transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
          done ? 'text-slate-400 line-through' : 'text-slate-100'
        }`}
      >
        {time && <span className="mr-2 whitespace-nowrap text-xs font-semibold tabular-nums text-sky-300">{time}</span>}
        <span className="break-words" style={strike.style}>
          {title}
        </span>
        {tag && <span className={`ml-2 whitespace-nowrap text-xs ${tag.className}`}>{tag.text}</span>}
      </button>
      {onGripDown && (
        <span
          aria-hidden
          onPointerDown={onGripDown}
          className="absolute right-1 top-1/2 hidden h-9 w-7 -translate-y-1/2 cursor-grab items-center justify-center rounded-md text-slate-500 hover:bg-slate-800 hover:text-slate-200 sm:flex"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
            <circle cx="5.5" cy="4" r="1.2" /><circle cx="10.5" cy="4" r="1.2" />
            <circle cx="5.5" cy="8" r="1.2" /><circle cx="10.5" cy="8" r="1.2" />
            <circle cx="5.5" cy="12" r="1.2" /><circle cx="10.5" cy="12" r="1.2" />
          </svg>
        </span>
      )}
    </div>
  )
}

/**
 * A routine's form: what it is and how often. Changes to one already made
 * save as they are made, and closing is done (no Done button). A new one is
 * added when the form closes or on Return, once it has a name.
 */
export function RoutineForm({ id, onDelete }: { id: string; onDelete: (r: Routine) => void }) {
  const t = useT()
  const fresh = id === 'new'
  const routine = useRoutineStore((s) => (fresh ? undefined : s.routines.find((r) => r.id === id)))
  const newEvery = useRoutineStore((s) => s.newEvery)
  const edit = useRoutineStore((s) => s.edit)
  const add = useRoutineStore((s) => s.add)
  const patch = useRoutineStore((s) => s.patch)
  const draft = useRoutineStore((s) => s.draft)
  const scheduling = useRoutineStore((s) => s.view === 'schedule')
  const [title, setTitle] = useState(routine?.title ?? draft.title ?? '')
  const [every, setEvery] = useState<Period>(routine?.every ?? newEvery)
  const [due, setDue] = useState<number>(dueMonth(routine?.due))
  // Its day and time, which put it on the Schedule. A new one made there is on
  // the day its + was in, else today.
  const [on, setOn] = useState<number>(routine ? (routine.on ?? 0) : (draft.on ?? (scheduling ? isoWeekday(new Date()) : 0)))
  const [at, setAt] = useState(routine?.at ?? '')
  const [date, setDate] = useState<number>(routine?.date ?? 0)
  const pickDate = (n: number) => {
    setDate(n)
    if (routine && (routine.date ?? 0) !== n) void patch(routine.id, { date: n })
  }
  const timed = every === 'week' || every === 'day' || (every === 'month' && date > 0)
  const closed = useRef(false)
  // The twelve months on one line that swipes, with the SDK's edge fade.
  const monthsHint = useScrollHint<HTMLDivElement>()
  // The chosen month is in view when the row appears (December starts past the edge).
  const monthsRow = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (every !== 'year') return
    revealInRowSoon(() => monthsRow.current?.querySelector('.u-chip[aria-pressed="true"], .u-chip[aria-checked="true"]'), { behavior: 'auto' })
    // Only as the row appears, not on every pick.
  }, [every])

  // Deleted elsewhere (another device, Undo's other side): nothing to show.
  useEffect(() => {
    if (!fresh && !routine) edit(null)
  }, [fresh, routine, edit])

  const close = () => {
    if (closed.current) return
    closed.current = true
    if (fresh) void add(title, every, due, { on: every === 'week' ? on : 0, at: timed ? at : '', date: every === 'month' ? date : 0 })
    else if (routine && title.trim() && title.trim() !== routine.title) void patch(routine.id, { title })
    edit(null)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    close()
  }
  if (!fresh && !routine) return null

  return (
    <Modal title={fresh ? t('routine.new') : t('routine.tune')} onClose={close} backLabel={t('tab_routines')} phone="sheet">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className={label}>{t('routine.what')}</span>
          <span className={fieldWrap}>
            <input
              type="text"
              enterKeyHint="done"
              autoComplete="off"
              autoFocus={fresh}
              value={title}
              maxLength={500}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (routine && title.trim() && title.trim() !== routine.title) void patch(routine.id, { title })
              }}
              placeholder={t('routine.what_hint')}
              className={`${fieldInput} w-full`}
            />
          </span>
        </label>
        <div role="group" aria-label={t('routine.how_often')}>
          <span className={label}>{t('routine.how_often')}</span>
          <div className="u-chips" data-u-density="regular">
            {PERIODS.map((p) => (
              <PickChip
                key={p}
                selected={every === p}
                onClick={() => {
                  setEvery(p)
                  if (routine && routine.every !== p) void patch(routine.id, { every: p })
                }}
              >
                {t(EVERY[p])}
              </PickChip>
            ))}
          </div>
        </div>
        {/* Which day and what time (James, 2026-12-30: "Monday 10am Woking
            rhyme time"): a weekly one with a day, or a daily one with a
            time, is on the Schedule. */}
        {every === 'week' && (
          <div role="group" aria-label={t('sched.day')}>
            <span className={label}>{t('sched.day')}</span>
            <div className="u-chips" data-u-density="regular">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                <PickChip
                  key={n}
                  selected={on === n}
                  aria-label={n ? weekdayName(n, t.locale, 'long') : undefined}
                  onClick={() => {
                    setOn(n)
                    if (routine && (routine.on ?? 0) !== n) void patch(routine.id, { on: n })
                  }}
                >
                  {n ? weekdayName(n, t.locale, 'short') : t('sched.any_day')}
                </PickChip>
              ))}
            </div>
          </div>
        )}
        {/* Which date (James, 2027-01-02: "an optional date eg every month...
            on the 15th"), laid out as a calendar's rows of seven. */}
        {every === 'month' && (
          <div role="group" aria-label={t('routine.date')}>
            <span className={label}>{t('routine.date')}</span>
            <div className="u-chips" data-u-density="regular">
              <PickChip selected={date === 0} onClick={() => pickDate(0)}>
                {t('sched.any_day')}
              </PickChip>
            </div>
            <div className="mt-2 grid max-w-sm grid-cols-7 gap-1">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={date === n}
                  aria-label={t('routine.on_date', { day: dateText(n, t.locale) })}
                  onClick={() => pickDate(n)}
                  className={`h-10 rounded-lg text-sm tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                    date === n ? 'bg-orange-600 font-semibold text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            {date > 28 && <p className="mt-1.5 text-xs text-slate-500">{t('routine.date_short')}</p>}
          </div>
        )}
        {timed && (
          <label className="block">
            <span className={label}>{t('sched.time')}</span>
            <span className={`${fieldWrap} max-w-44`}>
              <input
                type="time"
                value={at}
                onChange={(e) => {
                  setAt(e.target.value)
                  if (routine && (routine.at ?? '') !== e.target.value) void patch(routine.id, { at: e.target.value })
                }}
                className={fieldInput}
              />
            </span>
          </label>
        )}
        {/* Every year: due by the end of a month (James, 2026-12-17: "do
            accounts with deadlines possible by month e.g. end of January").
            December, the calendar year, unless another is picked. */}
        {every === 'year' && (
          <div role="group" aria-label={t('routine.due_by')}>
            <span className={label}>{t('routine.due_by')}</span>
            <div
              ref={(el) => {
                monthsRow.current = el
                monthsHint.ref(el)
              }}
              style={monthsHint.style} className={`-mx-1 overflow-x-auto px-1 pb-1 ${monthsHint.className}`}>
              <ChipGroup density="regular" style={{ flexWrap: 'nowrap' }}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <PickChip
                    key={m}
                    selected={due === m}
                    aria-label={monthName(t.locale, m, 'long')}
                    onClick={() => {
                      setDue(m)
                      if (routine && dueMonth(routine.due) !== m) void patch(routine.id, { due: m })
                    }}
                  >
                    {monthName(t.locale, m, 'short')}
                  </PickChip>
                ))}
              </ChipGroup>
            </div>
          </div>
        )}
        {routine && (
          <button
            type="button"
            className={btnDanger}
            onClick={() => {
              closed.current = true
              edit(null)
              onDelete(routine)
            }}
          >
            {t('c.delete')}
          </button>
        )}
      </form>
    </Modal>
  )
}
