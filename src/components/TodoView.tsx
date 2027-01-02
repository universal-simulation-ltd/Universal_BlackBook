import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button, GrowingTextarea, revealInRowSoon, useScrollHint, SelectCheckbox, SelectionBar, TOUCH_PHONE_QUERY, useDefaultView, useMediaQuery, useSelection, type UseDefaultView } from '@unisim/sdk'
import { CycleDots, SwipeRow, type SwipeSide as Side } from '@unisim/sdk'
import { useMove } from './MoveTo'
import { actionSwipe, deleteSwipe, FocusActions, pinSwipe, quietSwipe, SelectBar, SwipeGroup, SwipeItem, UndoBar, useAskDelete, useHold, useHoldSelect, useUndo, webSelBarWrap } from './SwipeActions'
import { usePhoneKit } from '../native/kit'
import { todayParts } from '../lib/birthday'
import { isList } from '../lib/lists'
import { addDays, dayBlock, DEADLINE_BOXES, deadlineBoxOf, groupByDeadline, periodLastDays, type DeadlineBox, compareDaily, compareDone, compareOpen, compareSnoozed, compareTodoName, groupByQuadrant, groupTodosByTag, isSorted, matrixBoxOf, quadrantMarks, quadrantOf, QUADRANTS, type MatrixBox, type Quadrant, type TodoGroup, daysUntil, dueLabel, dueShort, groupProgress, isSnoozed, matchesTodo, matchesTodoTags, shortDate, snoozeChoices, type Todo, type TodoItem } from '../lib/todos'
import { addedWhen, fold, lastOf, RECENT_CARDS_FROM } from '../lib/filter'
import { dropClass, useListDrag, type Drag } from './useListDrag'
import { DirectionSwitch, OrderPicker } from './OrderPicker'
import { useOrder, useStoredFlag } from './useOrder'
import { newId } from '../lib/id'
import { DAILY_OPEN_KEY, deadlineFoldId, foldDefault, kindOf, matrixFoldId, NO_DEADLINE_FOLD, ONGOING_FOLD, setFolds, useFolded, useFolds, type Folds } from '../lib/folds'
import { foldAsDefault, LongPressButton } from './longPress'
import { ColumnList } from './ColumnList'
import { CameraIcon, PhotoMark, PhotoStrip, useAddPhotos } from './Photos'
import { FullPage } from './FullPage'
import { QuickActions, type QuickButton } from './QuickActions'
import { TagSheet } from './TagSheet'
import { TintSheet, tintProps } from './Tint'
import { FormatBar, FormattedText, TextInPlaceBox, useFormatButton, useSavedText } from './TextInPlace'
import { plainFormat, toggleTick } from '../lib/format'
import { RecentCards } from './RecentCards'
import { TODO_ACTIONS, type TodoAction } from '../lib/quickActions'
import { copyText } from '../lib/clipboard'
import { shareText } from '../lib/share'
import { useNativeNav } from '../native/nav'
import { photoOwner } from '../lib/photos'
import { usePhotoStore } from '../stores/photoStore'
import type { Tag } from '../lib/types'
import { useBookStore } from '../stores/bookStore'
import { draftChanged, draftOnClose, draftToKind, useTodoStore, type TodoDraft } from '../stores/todoStore'
import { useSettingsStore } from '../stores/settingsStore'
import { listenForShake } from '../lib/shake'
import { Modal } from './Modal'
import { TagChip, TagDot } from './TagChip'
import { TagPicker } from './TagPicker'
import { TagCombo } from './TagCombo'
import { AddTyped, ListSearch, openListSearch } from './ListSearch'
import { Elsewhere } from './Elsewhere'
import { useT } from '../i18n'
import { DateField } from './DateField'
import { PinGlyph, btnDanger, checkboxCls, emptyBox, orbitRow, btnGhost, btnPrimary, btnSubtle, inputCls, BtnKey, label, PlusIcon, tabHeading, textareaCls, fieldInput, fieldWrap } from './ui'
import { autoFocusOK } from '../native/kit'
import { phoneScreens } from '../native/shell'
import { saveKeyLabel } from '../lib/saveKey'
import { isQuickTodo, TABLET_QUERY, TODO_LAYOUT_DEFAULT, TODO_LAYOUT_VIEW, TODO_LAYOUTS, type TodoLayout } from '../lib/todoLayout'
import { ActionChip, PickChip } from './SuiteChips'
import { TemplateForm } from './TemplateManager'
import { FieldInput, FieldValues } from './Fields'
import { fieldBrief, fieldLines } from '../lib/templates'
import { useNoteStore, useTodoKinds } from '../stores/noteStore'
import { useMatrixLabels } from './matrixLabels'
import { QUADRANT_LOOK, UNSORTED_LOOK } from '../lib/quadrantLook'

/**
 * The To-do tab (owner's request, 2026-09-27), there only with App
 * preferences ▸ To-do on. See lib/todos.ts for what a to-do is.
 *
 * Open ones by deadline, then a collapsed "N done" drawer. Tap the box to tick
 * one off, tap the card to edit it.
 */
export function TodoView() {
  const t = useT()
  const mx = useMatrixLabels()
  const openTune = useSettingsStore((s) => s.openTune)
  const todos = useTodoStore((s) => s.todos)
  const loaded = useTodoStore((s) => s.loaded)
  const editing = useTodoStore((s) => s.editing)
  const viewing = useTodoStore((s) => s.viewing)
  const edit = useTodoStore((s) => s.edit)
  const tagFilter = useTodoStore((s) => s.tagFilter)
  const setTagFilter = useTodoStore((s) => s.setTagFilter)
  const clearDone = useTodoStore((s) => s.clearDone)
  const tags = useBookStore((s) => s.tags)
  // Shut to start, unless a long press made open the default (lib/folds.ts).
  const [showDone, setShowDone] = useState(() => !foldDefault('done'))
  const [showSnoozed, setShowSnoozed] = useState(() => !foldDefault('snoozed'))
  // The Daily drawer (2026-11-20): open to start, and kept as left on this device.
  const [showDaily, setShowDailyState] = useState(() => {
    try {
      const kept = localStorage.getItem(DAILY_OPEN_KEY)
      return kept === null ? !foldDefault('daily') : kept !== '0'
    } catch {
      return true
    }
  })
  const setShowDaily = (fn: (v: boolean) => boolean) =>
    setShowDailyState((v) => {
      const next = fn(v)
      try {
        localStorage.setItem(DAILY_OPEN_KEY, next ? '1' : '0')
      } catch {
        /* private mode: just this visit */
      }
      return next
    })
  const renew = useTodoStore((s) => s.renew)
  // A new day unticks yesterday's daily ones: on opening the tab, on coming
  // back to the app, and once a minute while it stays open over midnight.
  useEffect(() => {
    void renew()
    const onShowPage = () => {
      if (document.visibilityState === 'visible') void renew()
    }
    document.addEventListener('visibilitychange', onShowPage)
    const timer = setInterval(() => void renew(), 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onShowPage)
      clearInterval(timer)
    }
  }, [renew])
  // The to-dos the Snooze sheet is open on (a row's, the detail's, or a selection).
  const [snoozing, setSnoozing] = useState<string[] | null>(null)
  const snooze = useTodoStore((s) => s.snooze)
  // The to-dos the Priority sheet is open on (a row's hidden button or a selection).
  const [prioritising, setPrioritising] = useState<string[] | null>(null)
  const setQuadrant = useTodoStore((s) => s.setQuadrant)
  const setOngoing = useTodoStore((s) => s.setOngoing)
  const patch = useTodoStore((s) => s.patch)
  // The tab's search (James, 2026-10-23): pulled down on a phone, a box
  // elsewhere; never remembered.
  const [query, setQuery] = useState('')
  const saveDraft = useTodoStore((s) => s.save)
  // View ▸ To buy and the like (James, 2027-01-02): only that kind, and what
  // is added while it is on show is one of them.
  const kinds = useTodoKinds()
  const kindFilter = useTodoStore((s) => s.kindFilter)
  const setKindFilter = useTodoStore((s) => s.setKindFilter)
  // A filter for a kind since deleted (here or on another device) shows everything.
  const kind = kinds.find((x) => x.id === kindFilter) ?? null
  const saveTodo = (draft: TodoDraft) => saveDraft(kind ? { ...draft, templateId: kind.id } : draft)
  // What was typed in the search, added as it is (James, 2026-10-26: "it
  // should appear straight in the todo instead of the full add screen"), by
  // its Add button or Return. The search empties, so the new one shows; + at
  // the top is still the full form.
  const addTyped = (text: string, box?: Quadrant, due?: string) => {
    const title = text.trim().replace(/\s+/g, ' ')
    if (!title) return
    void saveTodo({ title, details: '', tagIds: [], ...(box ? quadrantMarks(box) : {}), ...(due ? { due } : {}) })
    setQuery('')
  }
  const doneId = useId()
  const snoozedId = useId()
  const dailyId = useId()
  const hintId = useId()
  const setPinned = useTodoStore((s) => s.setPinned)
  const setDone = useTodoStore((s) => s.setDone)
  const move = useTodoStore((s) => s.move)
  const remove = useTodoStore((s) => s.remove)
  const restore = useTodoStore((s) => s.restore)
  const [openRow, setOpenRow] = useState<{ id: string; side: Side } | null>(null)
  // The phone's block (Today, a matrix box) whose add line a swipe opened.
  const [addingIn, setAddingIn] = useState<string | null>(null)
  // The to-do whose first item's box the swipe's Add opened.
  const [firstFor, setFirstFor] = useState<string | null>(null)
  const addFirst = (id: string) => {
    // A box open elsewhere saves what was typed in it before this one opens.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    // Inside the tap, so iOS raises the keyboard. List and detail opens it in
    // the pane, so that to-do is picked too.
    flushSync(() => {
      setPicked(id)
      setFirstFor(id)
    })
  }
  // Delete, with Undo for a few seconds (James, 2026-10-25): the swipe and
  // the row's own Delete both come here; the form's Delete still asks.
  const undo = useUndo<Todo[]>(async (xs) => {
    for (const x of xs) await restore(x)
  })
  const removeManyWithUndo = (xs: Todo[]) => {
    if (!xs.length) return
    undo.deleted(xs)
    for (const x of xs) void remove(x.id)
  }
  const removeWithUndo = (x: Todo) => removeManyWithUndo([x])
  // The phone's strike-through swipe ticks one off, with Undo for a few
  // seconds as a delete has (James, 2026-11-26: "keep Undo after completing").
  const doneUndo = useUndo<Todo>((x) => setDone(x.id, false))
  const strikeDone = (x: Todo) => {
    doneUndo.deleted(x)
    void setDone(x.id, true)
  }
  // Select ▸ Move: to Contacts or Notes (MoveTo).
  const moveTo = useMove('todos')

  const { drag, dragStart, gripDown } = useListDrag(
    'todo',
    (id, target, after) => {
      // Order by ▸ Matrix: let go on a box's own space and it goes in that
      // box; on a to-do in another box, in that box at that place.
      if (target.startsWith(QUADRANT_DROP)) return void setQuadrant([id], target.slice(QUADRANT_DROP.length) as MatrixBox)
      // Order by ▸ Deadline (James, 2026-12-15): let go on Today, This week or
      // This month and it is due by the end of it. On a to-do, it takes that
      // one's box (or, in Overdue, Later and No deadline, that one's deadline).
      if (target.startsWith(DEADLINE_DROP)) return void patch(id, { due: dueBy(target.slice(DEADLINE_DROP.length) as DueBox) })
      if (orderBy === 'deadline') {
        const on = useTodoStore.getState().todos.find((x) => x.id === target)
        if (!on) return
        const box = on.due === block.day ? 'day' : on.due ? deadlineBoxOf(on.due, today) : undefined
        return void patch(id, { due: box === 'day' || box === 'week' || box === 'month' ? dueBy(box) : on.due })
      }
      const over = orderBy === 'matrix' ? useTodoStore.getState().todos.find((x) => x.id === target) : undefined
      void (async () => {
        if (over) await setQuadrant([id], matrixBoxOf(over))
        await move(id, target, after)
      })()
    },
    // Held and let go without moving: that selects (James, 2026-10-25) — the
    // phone's select bar, or on a touch screen on the website the row's tick box.
    // Not in the phone's matrix (James, 2026-12-15: "tap and drag the items
    // between the different categories instead of activating the select"):
    // there the hold only lifts, and Select is a swipe left (openItem).
    (id) => {
      if (web) wsel.setMany([id], true)
      else if (!categorised) openSel.start(id)
    },
    // Order by ▸ Matrix: a box's own space (an empty box, or around its list).
    (x, y) => {
      for (const el of document.querySelectorAll<HTMLElement>('[data-quadrant]')) {
        const r = el.getBoundingClientRect()
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { id: QUADRANT_DROP + el.dataset.quadrant, after: true }
      }
      for (const el of document.querySelectorAll<HTMLElement>('[data-deadline-box]')) {
        const r = el.getBoundingClientRect()
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { id: DEADLINE_DROP + el.dataset.deadlineBox, after: true }
      }
      return null
    },
  )
  // Once per mount, as in ContactList: a tab left open over midnight keeps
  // yesterday's "Due today" until it is reopened.
  const today = useMemo(() => todayParts(), [])

  const byId = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags])
  // Only tags some to-do actually carries: a filter chip that can only ever
  // empty the list is not a filter.
  const usedTags = useMemo(() => {
    const used = new Set(todos.flatMap((t) => t.tagIds))
    return tags.filter((t) => !isList(t) && used.has(t.id))
  }, [todos, tags])
  // A filter tag nobody carries any more (the last one was edited off it)
  // would filter to nothing with no lit chip to explain why.
  const kindId = kind?.id
  const activeFilter = tagFilter.filter((id) => usedTags.some((t) => t.id === id))
  // Tags whose name a word starts with what is typed (a leading # is fine).
  const tagHits = useMemo(() => {
    const q = fold(query.trim().replace(/^#/, ''))
    if (!q) return []
    return usedTags.filter((tag) => !activeFilter.includes(tag.id) && fold(tag.name).split(/\s+/).some((w) => w.startsWith(q))).slice(0, 6)
  }, [query, usedTags, activeFilter])
  const filterByHit = (id: string) => {
    setTagFilter([...activeFilter, id])
    setQuery('')
  }
  const open = useMemo(
    () =>
      todos
        .filter((t) => !t.daily && !t.doneAt && !isSnoozed(t, today) && ofKind(t, kindId) && matchesTodoTags(t, activeFilter) && matchesTodo(t, query, byId))
        .sort(compareOpen),
    [todos, kindId, activeFilter, query, byId, today],
  )
  // Order by (James, 2026-11-29: "as well as the filter, add in an order by …
  // order by tag … groups each of the to-dos in a collapsible of each tag"),
  // kept as left on this device. Only the open ones: Daily, Snoozed and Done
  // keep their own drawers and orders. "Yours" is the list as it always was
  // (pinned, your dragged order, then deadlines) and the only one a drag can
  // re-order; by Tag or by Name a hold still selects.
  const orderState = useOrder<TodoOrder>('todo-order', 'yours', TODO_ORDERS, TODO_ORDER_KEY)
  const orderBy = orderState.order
  const reorderable = orderBy === 'yours'
  // The matrix's boxes keep your order inside them, and a drag also moves a
  // to-do from one box to another.
  // Matrix and Deadline split the list into boxes (James, 2026-12-15): there
  // a hold lifts a to-do to drag it into another box, and Select is a swipe.
  const categorised = isBoxView(orderBy)
  // One view at a time: the tab opening on Deadline or Matrix (the default, or
  // a nav button's) is not also on the kind last shown.
  useEffect(() => {
    if (kindFilter && isBoxView(orderBy)) setKindFilter(null)
  }, [kindFilter, orderBy, setKindFilter])
  // View ▸ All goes back to the order the list last had.
  const [listOrder, setListOrder] = useState<ListOrder>(isBoxView(orderBy) ? 'yours' : orderBy)
  useEffect(() => {
    if (!isBoxView(orderBy)) setListOrder(orderBy)
  }, [orderBy])
  const draggable = reorderable || categorised
  // Ongoing ones (James, 2026-12-10) sit in their own block above the list,
  // above the matrix's four boxes too; they stay in `open`, so swipes, the
  // hold's select bar and dragging treat them like any other. The block shows
  // in Order by ▸ Deadline; its pin shows it at the top of every order (James,
  // 2026-12-14: "Show it first in deadline, but have the pin which pins it to
  // the top of every tab"). Not shown, they are back in the list.
  const ongoingPinned = useSettingsStore((s) => s.ongoingPinned)
  const ongoingShown = orderBy === 'deadline' || ongoingPinned
  const ongoing = useMemo(() => (ongoingShown ? open.filter((x) => x.ongoing) : []), [open, ongoingShown])
  // The Today block (James, 2026-12-14), just under
  // Ongoing, the open ones due today and a line that adds one due today. With
  // none left, and Tune's own Prepare for tomorrow on, it turns to Prepare for
  // tomorrow, in another colour: tomorrow's deadlines and a line that adds
  // for tomorrow (lib/todos.ts ▸ dayBlock).
  // The rest stay in Order by ▸ Deadline. Like Ongoing they stay in `open`,
  // and an ongoing one stays in Ongoing. Like Ongoing it shows in Order by ▸
  // Deadline, and pinned in every order (James, 2026-12-14: "pin it to every
  // filter if it's pinned").
  const todayPinned = useSettingsStore((s) => s.todayPinned)
  const setSetting = useSettingsStore((s) => s.set)
  const dayShown = orderBy === 'deadline' || todayPinned
  const prepareOn = useSettingsStore((s) => s.prepareTomorrow)
  const block = useMemo(() => dayBlock(todos, today, prepareOn), [todos, today, prepareOn])
  const dayList = useMemo(() => (dayShown ? open.filter((x) => !(ongoingShown && x.ongoing) && x.due === block.day) : []), [open, dayShown, ongoingShown, block.day])
  const rest = useMemo(
    () => (ongoing.length || dayList.length ? open.filter((x) => !ongoing.includes(x) && !dayList.includes(x)) : open),
    [open, ongoing, dayList],
  )
  // On, with no search or tag filter, the block and its add line show even
  // with nothing in it, as the matrix's boxes do.
  const emptyDay = dayShown && !kind && !query.trim() && activeFilter.length === 0
  const quads = useMemo(() => (orderBy === 'matrix' ? groupByQuadrant(rest) : null), [rest, orderBy])
  // Matrix order shows its four boxes (and their quick add) even with nothing
  // open, unless a search or a tag filter is what emptied them.
  const emptyMatrix = quads !== null && !query.trim() && activeFilter.length === 0
  const keepBoard = emptyMatrix || emptyDay
  // Two by two where there is the room; a phone stacks the four boxes.
  const matrixWide = useMediaQuery(phoneScreens() ? TABLET_QUERY : '(min-width: 768px)')
  // A phone held sideways: Order by ▸ Matrix shows the whole matrix, the four
  // boxes filling the screen between the bars, each scrolling on its own
  // (James, 2026-12-16: "Try whole matrix view"). Not while searching.
  const sideways = useMediaQuery('(orientation: landscape) and (max-height: 500px)')
  const wholeMatrix = phoneScreens() && sideways && orderBy === 'matrix' && !query.trim()
  // Order by ▸ Name, A to Z or Z to A (James, 2026-12-10: "show a small icon
  // to switch between A-Z and Z-A"); kept on this device.
  const [nameDesc, flipName] = useStoredFlag(TODO_NAME_DESC_KEY)
  // Order by ▸ Date (when it was added) and ▸ Deadline, each 1 to 9 or 9 to 1
  // (James, 2026-12-12). Date starts newest first; Deadline soonest first, and
  // shows only the ones with a deadline, the rest in a "No deadline" fold
  // (shut to start) under them. Both kept on this device.
  const [dateOldest, flipDate] = useStoredFlag(TODO_DATE_OLDEST_KEY)
  const [deadlineLatest, flipDeadline] = useStoredFlag(TODO_DEADLINE_LATEST_KEY)
  const ordered = useMemo(() => {
    if (orderBy === 'name') {
      const sorted = [...rest].sort(compareTodoName)
      return nameDesc ? sorted.reverse() : sorted
    }
    if (orderBy === 'date') {
      const sorted = [...rest].sort((a, b) => a.createdAt - b.createdAt)
      return dateOldest ? sorted : sorted.reverse()
    }
    return rest
  }, [rest, orderBy, nameDesc, dateOldest])
  // Order by ▸ Deadline's boxes (lib/todos.ts ▸ groupByDeadline): the Today
  // block above them, then Overdue, This week, This month, Later, each soonest
  // first (1–9) or latest first (9–1), and the No deadline fold.
  const dboxes = useMemo(() => (orderBy === 'deadline' ? groupByDeadline(rest, today, deadlineLatest) : null), [rest, orderBy, today, deadlineLatest])
  const noDeadline = dboxes?.none ?? []
  // This week and This month show even when empty (their + opens the search);
  // Overdue and Later only with some. Searching shows the results only.
  const ends = useMemo(() => periodLastDays(today), [today])
  // A month that ends this week has no This month left: its days are This week's.
  const monthLeft = ends.month > ends.week
  const dboxShown = (b: DeadlineBox) =>
    Boolean(dboxes && (dboxes[b].length || ((b === 'week' || (b === 'month' && monthLeft)) && !query.trim())))
  /** Due by the end of today (or of the tomorrow being prepared), this week or this month. */
  const dueBy = (box: DueBox) => (box === 'day' ? block.day : ends[box])
  // By Tag: a fold per tag in the book's own tag order, a to-do under each of
  // its tags, then the untagged ones. Folded groups are kept on this device.
  const tagGroups = useMemo(() => (orderBy === 'tag' ? groupTodosByTag(rest, usedTags) : []), [rest, usedTags, orderBy])
  // Their folds live in the same store as every other group's (lib/folds), so
  // the tab's Collapse all / Open all folds the tag groups too (James,
  // 2026-11-29: "collapse all should collapse the group of tags").
  const folds = useFolds()
  useEffect(migrateShutGroups, [])
  // Snoozed ones wait in their own drawer until their day (James, 2026-11-19).
  const snoozed = useMemo(
    () =>
      todos
        .filter((t) => isSnoozed(t, today) && ofKind(t, kindId) && matchesTodoTags(t, activeFilter) && matchesTodo(t, query, byId))
        .sort(compareSnoozed),
    [todos, kindId, activeFilter, query, byId, today],
  )
  const done = useMemo(
    () =>
      todos
        .filter((t) => !t.daily && t.doneAt && ofKind(t, kindId) && matchesTodoTags(t, activeFilter) && matchesTodo(t, query, byId))
        .sort(compareDone),
    [todos, kindId, activeFilter, query, byId],
  )
  // Daily ones (2026-11-20): their own drawer, ticked ones staying in it
  // (struck through) until tomorrow unticks them. A snoozed one waits in Snoozed.
  const daily = useMemo(
    () =>
      todos
        .filter((t) => t.daily && !isSnoozed(t, today) && ofKind(t, kindId) && matchesTodoTags(t, activeFilter) && matchesTodo(t, query, byId))
        .sort(compareDaily),
    [todos, kindId, activeFilter, query, byId, today],
  )
  const dailyDone = daily.filter((x) => x.doneAt).length

  const kit = usePhoneKit()
  // Shake to clear the done ones (Tune this app, off to start), with Undo.
  const shakeClear = useSettingsStore((s) => s.shakeClear)
  const removeManyRef = useRef(removeManyWithUndo)
  removeManyRef.current = removeManyWithUndo
  useEffect(() => {
    if (!shakeClear || !kit) return
    return listenForShake(() => {
      const gone = useTodoStore.getState().todos.filter((x) => x.doneAt && !x.daily)
      navigator.vibrate?.(30)
      // Felt, so say so: a shake with nothing to clear used to do nothing at all.
      if (!gone.length) return useNativeNav.getState().say(t('todo.shake_none'))
      removeManyRef.current(gone)
    })
  }, [shakeClear, kit])
  // The phone app's selection: hold a to-do, then the select bar (the
  // suite's phone rule), one per list. The website has tick boxes instead.
  const openSel = useHoldSelect(open.map((x) => x.id), Boolean(kit))
  const doneSel = useHoldSelect(done.map((x) => x.id), Boolean(kit))
  const snoozedSel = useHoldSelect(snoozed.map((x) => x.id), Boolean(kit))
  const dailySel = useHoldSelect(daily.map((x) => x.id), Boolean(kit))
  /**
   * The website's way to pick several (the suite rule, "Every list: select
   * several, then act"; @unisim/sdk 0.227), as on Contacts: a tick box beside
   * every to-do on show (the open ones, and the snoozed and done ones while
   * their drawers are open), Select all over the list, and once something is
   * ticked the count, Delete selected (asks, then Undo for six seconds), Pin,
   * Done / Not done, Snooze, Move and Clear. No mode: a to-do still opens with
   * a tap while others are ticked. Holding one on a touch screen ticks it.
   */
  const web = !phoneScreens()
  /** A list of tickable to-dos: on a wide computer, room between its cards for a hanging select box. */
  const ticks = web ? 'bb-ticks' : ''
  const onShow = [...(showDaily ? daily : []), ...open, ...(showSnoozed ? snoozed : []), ...(showDone ? done : [])]
  const wsel = useSelection(web ? onShow.map((x) => x.id) : [])
  const ticked = web ? onShow.filter((x) => wsel.has(x.id)) : []
  const tickedOpen = ticked.filter((x) => !x.doneAt)
  const tickedDone = ticked.filter((x) => x.doneAt)
  const holdTick = useHold((id) => wsel.setMany([id], true))
  // Ordered by Tag or Name there is no drag to own the hold, so a hold just
  // selects, as the drag's held-and-let-go does.
  const holdSelect = useHold((id) => (web ? wsel.setMany([id], true) : openSel.start(id)))
  const askDelete = useAskDelete(t('tsel.delete_title'), (n) => t.plural('tsel.delete_body', n))
  /**
   * A to-do with the website's tick box in a column of its own before it: the
   * row's own round box is Done, so the two must not share a corner. `hold`:
   * a touch screen's hold ticks it (the open ones' hold is the drag's).
   *
   * Two boxes side by side read as clutter (James, 2026-11-20), so the select
   * box shows only on hover, on keyboard focus in the row, or once something
   * is ticked; otherwise the row shows its Done box alone. On a wide computer
   * it hangs in the page's margin, and `bb-ticks` lists leave it a 2rem gap
   * between cards, so nothing moves when it appears; a touch screen has no
   * hover, and the column opens once a hold has ticked one. Always in the
   * page for a keyboard and a screen reader (index.css ▸ "To-do's select box").
   */
  const tickable = (x: Todo, look: Look, node: ReactNode, hold = false) =>
    web ? (
      <div className={`bb-tick relative flex items-start gap-1 ${look === 'card' ? 'h-full' : ''}`} onTouchStart={hold ? holdTick(x.id) : undefined}>
        <SelectCheckbox
          checked={wsel.has(x.id)}
          onChange={() => wsel.toggle(x.id)}
          label={t('nsel.select_label', { title: x.title || t('c.untitled') })}
          className={`bb-sel ml-1 shrink-0 ${look === 'card' ? 'mt-3' : 'mt-2.5'}`}
        />
        <div className={`min-w-0 flex-1 ${look === 'card' ? 'h-full' : ''}`}>{node}</div>
      </div>
    ) : (
      node
    )

  // The website's layout (lib/todoLayout.ts). Opens on the default; a tap on
  // another button is for this visit, a double tap makes it the default.
  const layoutDefault = useDefaultView<TodoLayout>(TODO_LAYOUT_VIEW, TODO_LAYOUT_DEFAULT, { views: TODO_LAYOUTS })
  const [layoutPick, setLayoutPick] = useState<TodoLayout>(layoutDefault.defaultView)
  // A default chosen in Tune this app while the tab is open shows at once.
  const shownDefault = useRef(layoutDefault.defaultView)
  useEffect(() => {
    if (shownDefault.current === layoutDefault.defaultView) return
    shownDefault.current = layoutDefault.defaultView
    setLayoutPick(layoutDefault.defaultView)
  }, [layoutDefault.defaultView])
  // The phone app on a tablet — an iPad, or a window that wide — has the
  // room for them too (James, 2026-11-18: "Yes, do the iPad"); a phone keeps
  // its own one-column list of cards.
  const tablet = useMediaQuery(TABLET_QUERY)
  const layouts = !phoneScreens() || tablet
  // A phone folds the search away (ListSearch); Collapse all goes in with it,
  // on the search box's line (James, 2026-12-15).
  const drawerSearch = useMediaQuery(TOUCH_PHONE_QUERY)
  // The detail pane needs the room; narrower, that layout is the plain list.
  // The phone app has no sidebar beside it, so an iPad upright is wide enough.
  const wide = useMediaQuery(phoneScreens() ? TABLET_QUERY : '(min-width: 1024px)')
  const layout: Shown = !layouts ? 'grid' : layoutPick === 'detail' && !wide ? 'list' : layoutPick
  // List and detail: the to-do shown in full. The first one until one is picked,
  // and again once the picked one is ticked off, filtered out or deleted.
  const [picked, setPicked] = useState<string | null>(null)
  const firstShown =
    (folds.has(ONGOING_FOLD) ? undefined : ongoing[0]) ??
    dayList[0] ??
    (orderBy === 'tag'
      ? tagGroups.find((g) => !folds.has(tagFoldId(g)))?.items[0]
      : quads
        ? ([...QUADRANTS, 'unsorted'] as const).filter((b) => !folds.has(matrixFoldId(b))).map((b) => quads[b][0]).find(Boolean)
        : dboxes
          ? (DEADLINE_BOXES.filter((b) => !folds.has(deadlineFoldId(b))).map((b) => dboxes[b][0]).find(Boolean) ?? (folds.has(NO_DEADLINE_FOLD) ? undefined : noDeadline[0]))
          : ordered[0])
  const current = layout === 'detail' ? (open.find((x) => x.id === picked) ?? firstShown ?? open[0]) : undefined
  // The groups on show that have a fold: list and detail's open ones are
  // single lines, their items in the pane.
  // The groups folded away: a fold re-splits the columns (ColumnList).
  // Collapse all steps through them (James, 2026-12-15): the categories (the
  // blocks, boxes and tag groups), then the grouped to-dos inside them.
  const foldCats = [
    ...(ongoing.length ? [ONGOING_FOLD] : []),
    ...(orderBy === 'tag' ? tagGroups.map(tagFoldId) : []),
    ...(noDeadline.length ? [NO_DEADLINE_FOLD] : []),
    ...DEADLINE_BOXES.filter(dboxShown).map(deadlineFoldId),
    // Every box on show, the empty ones (just their +) too (James, 2026-12-15:
    // "also collapse the categories which don't have any items"); searching
    // hides empty boxes, and Uncategorised shows only with some.
    ...(quads ? ([...QUADRANTS, 'unsorted'] as const).filter((b) => quads[b].length || (b !== 'unsorted' && !query.trim())).map(matrixFoldId) : []),
  ]
  const foldGroups = [
    ...onShow.filter((x) => x.items?.length && !(layout === 'detail' && !x.doneAt && open.includes(x))).map((x) => x.id),
  ]

  /** One open to-do, drawn the way `look` says; `list` is the run it sits in. */
  const openItem = (x: Todo, list: Todo[], i: number, look: Look) => (
    <li
      key={x.id}
      data-todo={x.id}
      className={`bb-todo relative ${itemClass(layout, look)} ${dropClass(drag, x.id)}`}
      style={drag?.id === x.id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, zIndex: 40 } : undefined}
    >
      {openSel.selecting ? (
        <SwipeItem id={x.id} select={openSel} name={x.title}>
          <TodoRow todo={x} byId={byId} today={today} look={look} />
        </SwipeItem>
      ) : tickable(x, look,
        <SwipeRow
          className="h-full rounded-xl"
          focusActions={false}
          open={openRow?.id === x.id ? openRow.side : null}
          onOpenChange={(side) => setOpenRow(side ? { id: x.id, side } : null)}
          // The phone app's swipe right strikes it through instead (TodoRow's
          // onStrike); Pin is in the hold's select bar there.
          left={
            web
              ? pinSwipe(Boolean(x.pinnedAt), x.title, () => {
                  setOpenRow(null)
                  void setPinned(x.id, !x.pinnedAt)
                })
              : undefined
          }
          // Delete at the edge; a to-do with no items yet has Add beside it,
          // which opens its first item's box (James, 2026-12-14).
          right={[
            deleteSwipe(x.title, () => {
              setOpenRow(null)
              removeWithUndo(x)
            }),
            // The matrix's and Deadline's hold drags, so Select is here (James, 2026-12-15).
            ...(categorised
              ? [
                  quietSwipe('select', t('nsel.select'), t('nsel.select_label', { title: x.title || t('c.untitled') }), () => {
                    setOpenRow(null)
                    openSel.start(x.id)
                  }),
                ]
              : []),
            ...(canAddFirst(x)
              ? [
                  quietSwipe('add', t('todo.swipe_add'), t('todo.group_first', { title: x.title || t('c.untitled') }), () => {
                    setOpenRow(null)
                    addFirst(x.id)
                  }),
                ]
              : []),
          ]}
        >
          <TodoRow
            todo={x}
            byId={byId}
            today={today}
            look={look}
            // Not while its Delete is showing: then a swipe right closes it.
            onStrike={!web && openRow?.id !== x.id ? () => strikeDone(x) : undefined}
            firstOpen={firstFor === x.id}
            onFirstDone={() => setFirstFor((f) => (f === x.id ? null : f))}
            lifted={drag?.id === x.id}
            current={current?.id === x.id}
            brief={layout === 'detail'}
            onOpen={layout === 'detail' ? () => setPicked(x.id) : undefined}
            onTouchStart={draggable ? dragStart(x.id) : holdSelect(x.id)}
            onGripDown={draggable ? gripDown(x.id) : undefined}
            onAddFirst={canAddFirst(x) ? () => addFirst(x.id) : undefined}
            extra={
              <RowActions
                todo={x}
                up={draggable && orderBy !== 'deadline' && i > 0 ? list[i - 1].id : null}
                down={draggable && orderBy !== 'deadline' && i < list.length - 1 ? list[i + 1].id : null}
                onDelete={() => removeWithUndo(x)}
                onAddFirst={canAddFirst(x) ? () => addFirst(x.id) : undefined}
                // The website's tick box is reachable by itself.
                onSelect={web ? undefined : () => openSel.start(x.id)}
                onSnooze={() => setSnoozing([x.id])}
                onPriority={() => setPrioritising([x.id])}
              />
            }
          />
        </SwipeRow>,
      )}
    </li>
  )
  const openList = (list: Todo[], look: Look, cls: string) => (
    <ColumnList className={cls} data-across={layout === 'grid' ? '' : undefined} aria-describedby={hintId} signature={columnSig(list, folds)}>
      {list.map((x, i) => openItem(x, list, i, look))}
    </ColumnList>
  )
  /**
   * The open ones in the chosen order: as they always were, A to Z, or a fold
   * per tag (the Daily drawer's look: a caret, the tag's chip and a count).
   */
  const orderedList = (look: Look, cls: string, stack = false) => (
    <>
      {pinnedBlocks(look, cls)}
      {orderedRest(look, cls, stack)}
    </>
  )
  const ongoingShut = folds.has(ONGOING_FOLD)
  /** Ongoing, then Today (or Prepare for tomorrow), above the list in every order. */
  const pinnedBlocks = (look: Look, cls: string) => (
    <>
      {ongoing.length > 0 && (
        <section aria-label={t('todo.ongoing')} className={`mb-3 rounded-2xl border p-2 ${web ? 'lg:pl-8' : ''} ${ONGOING_LOOK.box}`}>
          {/* Folds like the matrix's boxes (James, 2026-12-15); Collapse all
              takes it too. The pin stays outside the fold's button. */}
          <h2 className="flex items-center gap-1 px-0.5 pb-1">
            <LongPressButton
              onClick={() => setFolds([ONGOING_FOLD], !ongoingShut)}
              onLong={() => foldAsDefault(['ongoing'], ongoingShut)}
              aria-expanded={!ongoingShut}
              className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 rounded-lg px-1 py-0.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <svg viewBox="0 0 16 16" className={`h-3 w-3 shrink-0 self-center text-slate-500 transition-transform ${ongoingShut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
              </svg>
              <span className={`text-sm font-semibold ${ONGOING_LOOK.text}`}>
                <span aria-hidden>{ONGOING_LOOK.emoji} </span>
                {t('todo.ongoing')}
              </span>
              <span className="ml-auto text-xs tabular-nums text-slate-500">{ongoing.length}</span>
            </LongPressButton>
            {/* The + beside the count, as the matrix's boxes have (James,
                2026-12-21: "same for the ongoing box"): what is added is ongoing. */}
            {blockAdd(ONGOING_ADD, t('todo.ongoing'), ONGOING_LOOK.text, ongoingShut ? () => setFolds([ONGOING_FOLD], false) : undefined)}
            {blockPin(ongoingPinned, ONGOING_LOOK.text, () => setSetting({ ongoingPinned: !ongoingPinned }))}
          </h2>
          {!ongoingShut && openList(ongoing, look, cls)}
          {!ongoingShut && addingIn === ONGOING_ADD && (
            <QuickAddLine
              name={t('todo.ongoing')}
              iconClass={ONGOING_LOOK.text}
              web={web}
              focus
              onLeave={addLeft(ONGOING_ADD)}
              onAdd={(title) => void saveTodo({ title, details: '', tagIds: [], ongoing: true })}
            />
          )}
        </section>
      )}
      {dayShown && (dayList.length > 0 || emptyDay) && dayBlockBox(look, cls)}
    </>
  )
  /**
   * Open (or put away) a block's add line; `unfold` opens a shut block first.
   * Inside the tap, so iOS raises the keyboard.
   */
  const openAdd = (id: string, unfold?: () => void) => {
    if (addingIn === id) return setAddingIn(null)
    unfold?.()
    flushSync(() => setAddingIn(id))
  }
  /** The + beside a block's count: opens its add line, at the foot of the block. */
  const blockAdd = (id: string, name: string, lit: string, unfold?: () => void) => (
    <button
      type="button"
      onClick={() => openAdd(id, unfold)}
      aria-pressed={addingIn === id}
      aria-label={`${t('c.add_new')}: ${name}`}
      title={t('c.add_new')}
      className={`-my-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${lit}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </button>
  )
  /** A block's pin: pinned, it shows at the top of every order, not only Deadline. */
  const blockPin = (pinned: boolean, lit: string, onToggle: () => void) => (
    <button
      type="button"
      aria-pressed={pinned}
      aria-label={t(pinned ? 'todo.block_unpin' : 'todo.block_pin')}
      title={t(pinned ? 'todo.block_unpin' : 'todo.block_pin')}
      onClick={onToggle}
      className={`-my-1 flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${pinned ? lit : 'text-slate-500 hover:text-slate-300'}`}
    >
      <PinGlyph filled={pinned} />
    </button>
  )
  /**
   * A block's title line. On the phone its add line is put away while the
   * block has to-dos (James, 2026-12-14: "swipe left to reveal add item on
   * the block e.g. today tasks to make the UI cleaner"): swiping the title
   * left shows Add item, which opens the line with the keyboard up. Only the
   * title swipes, so the to-dos keep their own swipes. An empty block still
   * shows its line (James, 2026-12-14: an empty Today is just its add line).
   */
  const blockHead = (id: string, name: string, box: string, head: ReactNode, onAdd?: () => void) =>
    web ? (
      head
    ) : (
      <div className="bb-blockhead" style={{ '--bb-front': opaqueTint(box) } as CSSProperties}>
        <SwipeRow
          className="rounded-xl"
          open={openRow?.id === id ? openRow.side : null}
          onOpenChange={(side) => setOpenRow(side ? { id, side } : null)}
          right={quietSwipe('add', t('todo.swipe_add'), `${t('todo.q_add')}: ${name}`, () => {
            setOpenRow(null)
            // Inside the tap, so iOS raises the keyboard.
            if (onAdd) onAdd()
            else flushSync(() => setAddingIn(id))
          })}
        >
          {head}
        </SwipeRow>
      </div>
    )
  const addShown = (id: string, empty: boolean) => web || empty || addingIn === id
  const addLeft = (id: string) => () => setAddingIn((a) => (a === id ? null : a))
  const dayBlockBox = (look: Look, cls: string) => {
    const dayLook = block.tomorrow ? TOMORROW_LOOK : TODAY_LOOK
    const name = block.tomorrow ? t('todo.prepare_tomorrow') : t('todo.today')
    const over = drag?.target?.id === DEADLINE_DROP + 'day'
    return (
      <section
        aria-label={name}
        data-deadline-box={orderBy === 'deadline' ? 'day' : undefined}
        className={`mb-3 rounded-2xl border p-2 ${web ? 'lg:pl-8' : ''} ${dayLook.box} ${over ? 'ring-2 ring-orange-400' : ''}`}
      >
        {blockHead('block:day', name, dayLook.box,
        <h2 className="flex flex-wrap items-baseline gap-x-2 px-1.5 pb-1.5">
          <span className={`text-sm font-semibold ${dayLook.text}`}>
            <span aria-hidden>{dayLook.emoji} </span>
            {name}
          </span>
          <span className="ml-auto flex items-center gap-1">
            {dayList.length > 0 && <span className="text-xs tabular-nums text-slate-500">{dayList.length}</span>}
            {blockPin(todayPinned, dayLook.text, () => setSetting({ todayPinned: !todayPinned }))}
          </span>
        </h2>)}
        {/* An empty Today is just its add line (James, 2026-12-14: "When today's
            tasks is empty, just show the add task"); an empty tomorrow says so. */}
        {dayList.length > 0 ? openList(dayList, look, cls) : block.tomorrow && <p className="px-1.5 pb-0.5 text-xs text-slate-500">{t('todo.tomorrow_none')}</p>}
        {addShown('block:day', dayList.length === 0) && (
          <QuickAddLine
            name={name}
            iconClass={dayLook.text}
            web={web}
            focus={addingIn === 'block:day'}
            onLeave={addLeft('block:day')}
            onAdd={(title) => void saveTodo({ title, details: '', tagIds: [], due: block.day })}
          />
        )}
      </section>
    )
  }
  const orderedRest = (look: Look, cls: string, stack: boolean) =>
    quads ? (
      matrixBoard(quads, look, cls, stack)
    ) : orderBy === 'deadline' ? (
      deadlineBoard(look, cls)
    ) : orderBy !== 'tag' ? (
      openList(ordered, look, cls)
    ) : (
      <div className="space-y-3">
        {tagGroups.map((g) => {
          const key = groupKey(g)
          const fold = tagFoldId(g)
          const shut = folds.has(fold)
          return (
            <section key={key}>
              <LongPressButton
                onClick={() => setFolds([fold], !shut)}
                onLong={() => foldAsDefault(['tag'], shut)}
                aria-expanded={!shut}
                className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-slate-500 transition-colors hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform ${shut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                  <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
                </svg>
                {g.tag ? (
                  <TagChip name={g.tag.name} colour={g.tag.colour} pattern={g.tag.pattern} />
                ) : (
                  <span className="font-medium text-slate-400">{t('filter.untagged')}</span>
                )}
                <span className="tabular-nums">{g.items.length}</span>
              </LongPressButton>
              {!shut && <div className="mt-2">{openList(g.items, look, cls)}</div>}
            </section>
          )
        })}
      </div>
    )
  /** Order by ▸ Deadline: the ones with a deadline, then the "No deadline" fold. */
  const deadlineBoard = (look: Look, cls: string) => {
    const shut = folds.has(NO_DEADLINE_FOLD)
    const box = (b: DeadlineBox) => {
      if (!dboxes || !dboxShown(b)) return null
      const items = dboxes[b]
      const fold = deadlineFoldId(b)
      const boxShut = folds.has(fold)
      const lk = DEADLINE_LOOK[b]
      const name = t(DEADLINE_NAME[b])
      const target = b === 'week' || b === 'month'
      const over = target && drag?.target?.id === DEADLINE_DROP + b
      return (
        <section
          key={b}
          data-deadline-box={target ? b : undefined}
          aria-label={name}
          className={`rounded-2xl border p-2 ${web ? 'lg:pl-8' : ''} ${lk.box} ${over ? 'ring-2 ring-orange-400' : ''}`}
        >
          {blockHead(`block:${b}`, name, lk.box,
          <h2 className="px-0.5 pb-1">
            <LongPressButton
              onClick={() => setFolds([fold], !boxShut)}
              onLong={() => foldAsDefault([kindOf(fold)], boxShut)}
              aria-expanded={!boxShut}
              className="flex w-full flex-wrap items-baseline gap-x-2 rounded-lg px-1 py-0.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <svg viewBox="0 0 16 16" className={`h-3 w-3 shrink-0 self-center text-slate-500 transition-transform ${boxShut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
              </svg>
              <span className={`text-sm font-semibold ${lk.text}`}>
                <span aria-hidden>{lk.emoji} </span>
                {name}
              </span>
              <span className="ml-auto text-xs tabular-nums text-slate-500">{items.length}</span>
            </LongPressButton>
          </h2>, openListSearch)}
          {!boxShut && items.length > 0 && openList(items, look, cls)}
          {/* As the matrix's boxes: an empty one has a +, which opens the
              search, where the chips under it add straight into a box. */}
          {!boxShut && items.length === 0 && (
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
        </section>
      )
    }
    return (
      <div className="space-y-3">
        {DEADLINE_BOXES.map(box)}
        {noDeadline.length > 0 && (
          <section>
            <LongPressButton
              onClick={() => setFolds([NO_DEADLINE_FOLD], !shut)}
              onLong={() => foldAsDefault(['deadline'], shut)}
              aria-expanded={!shut}
              className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-slate-500 transition-colors hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform ${shut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
              </svg>
              <span className="font-medium text-slate-400">{t('todo.no_deadline')}</span>
              <span className="tabular-nums">{noDeadline.length}</span>
            </LongPressButton>
            {!shut && <div className="mt-2">{openList(noDeadline, look, cls)}</div>}
          </section>
        )}
      </div>
    )
  }
  /**
   * Order by ▸ Matrix (James, 2026-12-09): the open ones in the urgent /
   * important matrix's four boxes, each in your own order. Urgent on the
   * left, important on top; a phone (or the narrow list beside the detail
   * pane) stacks them, Do first at the top. Drag a to-do into another box,
   * or use Priority (its page, Fine-tune, the select bar) to move it.
   */
  const matrixBoard = (groups: Record<MatrixBox, Todo[]>, look: Look, cls: string, stack: boolean) => {
    const two = matrixWide && !stack
    const whole = wholeMatrix && !stack
    // Uncategorised (James, 2026-12-15): the open ones not placed yet, under
    // the four boxes (above Done) while there are any. Every section folds;
    // Later starts shut.
    const section = (b: MatrixBox) => {
      const items = groups[b]
      const over = drag?.target?.id === QUADRANT_DROP + b
      const fold = matrixFoldId(b)
      // The whole matrix keeps every box open: a folded one would leave a hole.
      const shut = !whole && folds.has(fold)
      const lk = b === 'unsorted' ? UNSORTED_LOOK : QUADRANT_LOOK[b]
      const name = b === 'unsorted' ? t('todo.unsorted') : mx.box(b)
      const note = b === 'unsorted' ? t('todo.unsorted_note') : mx.note(b)
      // Searching shows the results only (James, 2026-12-15): no empty boxes.
      if (query.trim() && items.length === 0) return null
      // A + beside the count (James, 2026-12-21: "a [+] button next to the
      // group number … to quickly add a task into that category"): it opens
      // an add line at the foot of the box (a shut one opens first), and
      // what is typed there goes straight into this box. The empty box's +
      // and the phone's swipe on the title open the same line; left empty,
      // it is put away again.
      const addId = `block:${b}`
      const adding = addingIn === addId
      const unfold = shut ? () => setFolds([fold], false) : undefined
      const addHere = () => openAdd(addId, unfold)
      return (
        <section
          key={b}
          data-quadrant={b}
          aria-label={`${name}, ${note}`}
          className={`rounded-2xl border p-2 ${web ? 'lg:pl-8' : ''} ${whole ? 'min-h-0 overflow-y-auto overscroll-contain' : ''} ${lk.box} ${over ? 'ring-2 ring-orange-400' : ''}`}
        >
          {blockHead(addId, name, lk.box,
          <h2 className="flex items-center gap-1 px-0.5 pb-1">
            <LongPressButton
              onClick={() => setFolds([fold], !shut)}
              onLong={() => foldAsDefault([kindOf(fold)], shut)}
              aria-expanded={!shut}
              className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 rounded-lg px-1 py-0.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <svg viewBox="0 0 16 16" className={`h-3 w-3 shrink-0 self-center text-slate-500 transition-transform ${shut ? '' : 'rotate-90'}`} fill="currentColor" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
              </svg>
              <span className={`text-sm font-semibold ${lk.text}`}>
                <span aria-hidden>{lk.emoji} </span>
                {name}
              </span>
              <span className="text-xs text-slate-500">{note}</span>
              <span className="ml-auto text-xs tabular-nums text-slate-500">{items.length}</span>
            </LongPressButton>
            {blockAdd(addId, name, lk.text, unfold)}
          </h2>, addHere)}
          {!shut && items.length > 0 && openList(items, two ? 'row' : look, two ? `${listClass('list')} ${ticks}` : cls)}
          {!shut && adding && (
            <QuickAddLine
              name={name}
              iconClass={lk.text}
              web={web}
              focus
              onLeave={addLeft(addId)}
              onAdd={(title) => void saveTodo({ title, details: '', tagIds: [], ...(b === 'unsorted' ? {} : quadrantMarks(b)) })}
            />
          )}
          {/* An empty box keeps its big + too, opening the same add line. The
              search at the top still adds as well, Return or straight into a
              box from the small matrix under it (QuadrantPick). */}
          {!shut && !whole && !adding && items.length === 0 && (
            <button
              type="button"
              onClick={addHere}
              aria-label={`${t('c.add_new')}: ${name}`}
              title={t('c.add_new')}
              className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl border border-dashed border-slate-700 transition-colors hover:border-solid hover:border-orange-500 hover:bg-slate-800/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${lk.text}`}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}
        </section>
      )
    }
    return (
      <div className="space-y-3">
        <div className={whole ? 'bb-wholegrid' : two ? 'grid grid-cols-2 items-stretch gap-3' : 'space-y-3'}>{QUADRANTS.map(section)}</div>
        {groups.unsorted.length > 0 && section('unsorted')}
      </div>
    )
  }
  const recentId = useId()
  const recent = useMemo(() => (open.length < RECENT_CARDS_FROM ? {} : lastOf(open)), [open])
  const recentCards = [
    ...(recent.added ? [{ todo: recent.added, label: t('list.card_added', { when: addedWhen(recent.added.createdAt) }) }] : []),
    ...(recent.edited ? [{ todo: recent.edited, label: t('list.card_edited', { when: addedWhen(recent.edited.updatedAt) }) }] : []),
  ]
  const todoViews = (
    <TodoViews
      order={orderState}
      listOrder={listOrder}
      kind={kind?.id ?? null}
      onKind={setKindFilter}
      deadline={
        <DirectionSwitch first="1–9" second="9–1" secondOn={deadlineLatest} label={t('todo.deadline')} onFlip={flipDeadline} />
      }
      onRenameMatrix={() => openTune('matrix')}
    />
  )
  const orderPicker = (
    <OrderPicker
      id="todo"
      label={t('todo.order_by')}
      state={orderState}
      options={LIST_ORDERS.map((o) => ({
        id: o,
        label:
          o === 'yours' ? t('todo.order_yours')
          : o === 'tag' ? t('todo.order_tag')
          : o === 'date' ? t('notes.order_date')
          : t('todo.order_name'),
      }))}
      after={(o) =>
        o === 'date' ? (
          <DirectionSwitch
            first={t('notes.new_short')}
            second={t('notes.old_short')}
            secondOn={dateOldest}
            label={t('todo.order_by')}
            onFlip={flipDate}
          />
        ) : o === 'name' && (
          <DirectionSwitch
            first="A–Z"
            second="Z–A"
            secondOn={nameDesc}
            label={t('todo.order_by')}
            onFlip={flipName}
          />
        )
      }
    />
  )
  // The lanes have Ongoing and Today above them, as every other layout does.
  const quick = layout === 'lanes' ? rest.filter(isQuickTodo) : []
  const bigger = layout === 'lanes' ? rest.filter((x) => !isQuickTodo(x)) : []
  // The done ones: rows, except where the open ones are cards.
  const doneLook: Look = layout === 'grid' || layout === 'cards' ? 'card' : 'row'
  const doneBase = listClass(layout === 'detail' || layout === 'lanes' ? 'list' : layout)
  const doneCls = `${doneBase} ${ticks}`

  return (
    <div className={`space-y-4 ${web && wsel.count > 0 ? 'bb-selecting' : ''}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={phoneScreens() ? 'bb-h1' : tabHeading}>{t('tab_todos')}</h1>
          {!phoneScreens() && <p className="text-sm text-slate-500">{t('todo.intro')}</p>}
        </div>
        {(layouts || (foldCats.length + foldGroups.length > 0 && !drawerSearch)) && (
          <div className="flex items-center gap-2">
            {!drawerSearch && <FoldAllButton cats={foldCats} groups={foldGroups} />}
            {layouts && <LayoutButtons value={layoutPick} dv={layoutDefault} onChange={setLayoutPick} />}
            {/* In the phone app the top bar's + does this. */}
            {layouts && !phoneScreens() && (
              <button type="button" className={btnPrimary} onClick={() => edit('new')}>
                <BtnKey>
                  <PlusIcon />
                </BtnKey>
                {t('c.add_new')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* On a phone the View row, its + included, is folded away with the
          search (James, 2027-01-02), as Notes' notebooks are. */}
      {!drawerSearch && todoViews}

      <ListSearch
        value={query}
        onChange={setQuery}
        label={t('todo.search')}
        // A kind on show keeps the drawer out, as a notebook does in Notes.
        // Deadline and Matrix do not: they say what they are down the page.
        filtering={activeFilter.length > 0 || kind !== null}
        onEnter={() => (query.trim().startsWith('#') && tagHits.length ? filterByHit(tagHits[0].id) : addTyped(query))}
        aside={<FoldAllButton cats={foldCats} groups={foldGroups} />}
      >
        {drawerSearch && todoViews}
        {!kit && !categorised && orderPicker}
        {/* Only with Order by ▸ Tag (James, 2026-12-10), or while a filter is
            on (picked from the search, say), so it can always be seen and
            cleared. */}
        {usedTags.length > 0 && (orderBy === 'tag' || activeFilter.length > 0) && (
          <div role="group" aria-label={t('tags.filter_by')}>
            <TagCombo
              options={usedTags}
              isOn={(id) => activeFilter.includes(id)}
              chip={(t) => (
                <TagChip
                  name={t.name}
                  colour={t.colour} pattern={t.pattern}
                  selected={activeFilter.includes(t.id)}
                  onClick={() =>
                    setTagFilter(
                      activeFilter.includes(t.id) ? activeFilter.filter((x) => x !== t.id) : [...activeFilter, t.id],
                    )
                  }
                />
              )}
              suggestion={(t) => <TagChip name={t.name} colour={t.colour} pattern={t.pattern} />}
              onPick={(id) => setTagFilter([...activeFilter, id])}
              placeholder={t('tags.filter_by')}
              fullLabel={t('tags.show_all')}
            />
            {activeFilter.length > 0 && (
              <button type="button" className={`${btnSubtle} mt-1.5`} onClick={() => setTagFilter([])}>
                {t('c.clear')}
              </button>
            )}
          </div>
        )}
      </ListSearch>
      {/* On the phone, Order by floats above the tab bar, not in the pull-down. */}
      {kit && !categorised && orderPicker}
      {/* A tag named by what is typed: one tap filters by it (James,
          2026-12-10: "let people use a tag in the search box to quickly
          filter"). "#work" and Return does the same. */}
      {tagHits.length > 0 && (
        <div className="mb-2 u-chips" data-u-density="regular" role="group" aria-label={t('tags.filter_by')}>
          <span className="text-xs text-slate-500">{t('tags.filter_by')}</span>
          {tagHits.map((tag) => (
            <TagChip key={tag.id} name={tag.name} colour={tag.colour} pattern={tag.pattern} onClick={() => filterByHit(tag.id)} />
          ))}
        </div>
      )}
      {/* What was typed, as a new to-do's title. */}
      <AddTyped text={query} onAdd={addTyped} />
      {/* Order by ▸ Matrix: a small matrix under it, to put what was typed
          straight into a box (James, 2026-12-15). The Add line and Return
          still add it to Uncategorised. */}
      {orderBy === 'matrix' && !query.trim().startsWith('#') && <QuadrantPick text={query} onPick={(box) => addTyped(query, box)} />}
      {/* Order by ▸ Deadline: the same, due by the end of today, this week or
          this month (James, 2026-12-15). Return adds it with no deadline. */}
      {orderBy === 'deadline' && !query.trim().startsWith('#') && <DuePick text={query} month={monthLeft} onPick={(box) => addTyped(query, undefined, box === 'day' ? ends.day : ends[box])} />}

      {/* Select all and the bar only once one is ticked (James, 2026-11-26);
          until then the hovered row's own box is the way in. */}
      {web && wsel.count > 0 && (
        <div className={`${webSelBarWrap(wsel.count)} bb-tick-bar`}>
          <SelectionBar
            sel={wsel}
            confirm={askDelete.ask}
            onDelete={(ids) => removeManyWithUndo(todos.filter((x) => ids.includes(x.id)))}
            extra={
              <>
                {tickedOpen.length > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      for (const x of tickedOpen) void setPinned(x.id, true)
                      wsel.clear()
                    }}
                  >
                    {t('todo.pin')}
                  </Button>
                )}
                {tickedOpen.length > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      for (const x of tickedOpen) void setDone(x.id, true)
                      wsel.clear()
                    }}
                  >
                    {t('todo.mark_done_short')}
                  </Button>
                )}
                {tickedDone.length > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      for (const x of tickedDone) void setDone(x.id, false)
                      wsel.clear()
                    }}
                  >
                    {t('todo.not_done')}
                  </Button>
                )}
                {tickedOpen.length > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setSnoozing(tickedOpen.map((x) => x.id))
                      wsel.clear()
                    }}
                  >
                    {t('todo.snooze')}
                  </Button>
                )}
                {tickedOpen.length > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setPrioritising(tickedOpen.map((x) => x.id))
                      wsel.clear()
                    }}
                  >
                    {t('todo.priority')}
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => {
                    moveTo.start(ticked.map((x) => x.id))
                    wsel.clear()
                  }}
                >
                  {t('sel.move')}
                </Button>
              </>
            }
          />
        </div>
      )}

      {/* The last added and the last edited of the open ones, as on People
          (James, 2026-12-30). Not over the matrix or the deadline boxes, which
          fill the screen with their own blocks. */}
      {!categorised && (layout === 'grid' || layout === 'cards' || layout === 'list') && !query.trim() && activeFilter.length === 0 && !openSel.selecting && (
        <RecentCards
          headingId={recentId}
          heading={t('list.last_two')}
          cards={recentCards.map(({ todo, label }) => ({ id: todo.id, label, card: <TodoRow todo={todo} byId={byId} today={today} look="card" brief /> }))}
        />
      )}

      {daily.length > 0 && (
        <section>
          <LongPressButton
            onClick={() => setShowDaily((v) => !v)}
            onLong={() => foldAsDefault(['daily'], !showDaily)}
            aria-expanded={showDaily}
            aria-controls={dailyId}
            className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-slate-500 transition-colors hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform ${showDaily ? 'rotate-90' : ''}`} fill="currentColor" aria-hidden>
              <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
            </svg>
            <span aria-hidden>🔁</span>
            <span className="tabular-nums">{t('todo.daily_count', { done: dailyDone, count: daily.length })}</span>
          </LongPressButton>
          {showDaily && (
            <SwipeGroup>
              <div className="mt-2">
                <SelectBar
                  select={dailySel}
                  total={daily.length}
                  actions={[
                    { label: t('todo.mark_done_short'), onClick: (ids) => ids.forEach((id) => void setDone(id, true)) },
                    { label: t('todo.not_done'), onClick: (ids) => ids.forEach((id) => void setDone(id, false)) },
                    { label: t('sel.move'), onClick: moveTo.start },
                    { label: t('c.delete'), danger: true, onClick: (ids) => removeManyWithUndo(daily.filter((x) => ids.includes(x.id))) },
                  ]}
                />
              </div>
              {/* Swipe right ticks it (or unticks it), left deletes it. */}
              <ColumnList id={dailyId} className={`mt-2 ${doneCls}`} signature={columnSig(daily, folds)}>
                {daily.map((x) => (
                  <li key={x.id} className={itemClass(layout, doneLook)}>
                    {tickable(x, doneLook,
                    <SwipeItem
                      id={x.id}
                      name={x.title}
                      select={web ? undefined : dailySel}
                      left={
                        x.doneAt
                          ? actionSwipe('undone', t('todo.not_done'), t('todo.mark_undone', { title: x.title }), () => void setDone(x.id, false))
                          : web
                            ? actionSwipe('done', t('todo.mark_done_short'), t('todo.mark_done', { title: x.title }), () => void setDone(x.id, true))
                            : undefined
                      }
                      right={deleteSwipe(x.title, () => removeWithUndo(x))}
                      focus={[{ label: t('todo.delete_label', { title: x.title }), onClick: () => removeWithUndo(x) }]}
                    >
                      <TodoRow todo={x} byId={byId} today={today} look={doneLook} onStrike={!web && !x.doneAt ? () => strikeDone(x) : undefined} />
                    </SwipeItem>,
                    true)}
                  </li>
                ))}
              </ColumnList>
            </SwipeGroup>
          )}
        </section>
      )}

      {/* The matrix with nothing open still shows its four boxes, so each
          one's quick add is there to type into (2026-12-10). It is drawn in
          the same place as a full one, so adding the first to-do does not
          rebuild the box being typed in (that lost the next one typed). */}
      {loaded && todos.length === 0 && !keepBoard ? (
        <div className={`${emptyBox} px-6 py-14 text-center`}>
          <p className="text-sm text-slate-400">{phoneScreens() ? t('todo.none_phone') : t('todo.none')}</p>
        </div>
      ) : open.length === 0 && !keepBoard && daily.length > 0 && !query.trim() && activeFilter.length === 0 ? null : open.length === 0 && !keepBoard && query.trim() ? null : open.length === 0 && !keepBoard ? (
        <p className={`${emptyBox} px-6 py-8 text-center text-sm text-slate-400`}>
          {query.trim()
            ? t('todo.no_match')
            : kind && activeFilter.length === 0 && done.length + snoozed.length + daily.length === 0
              ? t('todo.kind_empty', { name: kind.name })
            : activeFilter.length > 0
              ? t('todo.none_tagged')
              : snoozed.length > 0
                ? t('todo.nothing_today')
                : t('todo.all_done')}
        </p>
      ) : (
        <>
        <SelectBar
          select={openSel}
          total={open.length}
          actions={[
            { label: t('todo.pin'), onClick: (ids) => ids.forEach((id) => void setPinned(id, true)) },
            { label: t('todo.mark_done_short'), onClick: (ids) => ids.forEach((id) => void setDone(id, true)) },
            { label: t('todo.snooze'), onClick: (ids) => setSnoozing(ids) },
            { label: t('todo.priority'), onClick: (ids) => setPrioritising(ids) },
            { label: t('sel.move'), onClick: moveTo.start },
            { label: t('c.delete'), danger: true, onClick: (ids) => removeManyWithUndo(open.filter((x) => ids.includes(x.id))) },
          ]}
        />
        {layout === 'detail' ? (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start gap-6">
            {/* One grid cell: Ongoing and Today sit over the list, not beside it. */}
            <div className="min-w-0">{orderedList('row', `${listClass('list')} ${ticks}`, true)}</div>
            {/* Stays in sight while the list scrolls under it. */}
            <aside className="bb-detail sticky top-4" aria-live="polite">
              {current && <TodoDetail key={current.id} todo={current} byId={byId} today={today} onSnooze={() => setSnoozing([current.id])} firstOpen={firstFor === current.id} onFirstDone={() => setFirstFor((f) => (f === current.id ? null : f))} />}
            </aside>
          </div>
        ) : layout === 'lanes' && reorderable ? (
          // Only the lanes with something in them; one alone takes the width.
          <>
          {pinnedBlocks('row', `${listClass('list')} ${ticks}`)}
          <div className={`grid items-start gap-6 ${ticks} ${quick.length && bigger.length ? 'min-[700px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]' : ''}`}>
            {quick.length > 0 && (
              <section>
                <h2 className="mb-1 px-2 text-xs font-semibold text-slate-500">{t('todo.lane_quick')}</h2>
                {openList(quick, 'row', `${listClass('list')} ${ticks}`)}
              </section>
            )}
            {bigger.length > 0 && (
              <section>
                <h2 className="mb-1 px-1 text-xs font-semibold text-slate-500">{t('todo.lane_bigger')}</h2>
                {openList(bigger, 'card', 'space-y-2')}
              </section>
            )}
          </div>
          </>
        ) : (
          // Ordered by Tag or Name, the lanes are one list: the order is the point.
          orderedList(layout === 'grid' || layout === 'cards' ? 'card' : 'row', `${listClass(layout === 'lanes' ? 'list' : layout)} ${ticks}`)
        )}
        </>
      )}
      <p id={hintId} className="sr-only">
        {t('todo.order_hint')}
      </p>
      {moveTo.ui}
      {askDelete.ui}
      {undo.item && (
        <UndoBar
          title={undo.item.length === 1 ? undo.item[0].title : ''}
          text={undo.item.length === 1 ? undefined : t.plural('sel.deleted', undo.item.length)}
          undo={undo}
        />
      )}
      {doneUndo.item && !undo.item && (
        <UndoBar title="" text={t('todo.struck', { title: doneUndo.item.title || t('c.untitled') })} undo={doneUndo} />
      )}

      {snoozed.length > 0 && (
        <section className="border-t border-slate-800 pt-3">
          <LongPressButton
            onClick={() => setShowSnoozed((v) => !v)}
            onLong={() => foldAsDefault(['snoozed'], !showSnoozed)}
            aria-expanded={showSnoozed}
            aria-controls={snoozedId}
            className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-slate-500 transition-colors hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform ${showSnoozed ? 'rotate-90' : ''}`} fill="currentColor" aria-hidden>
              <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
            </svg>
            <span className="tabular-nums">{t('todo.snoozed_count', { count: snoozed.length })}</span>
          </LongPressButton>
          {showSnoozed && (
            <SwipeGroup>
              {/* The phone's hold to select, as on the open and done ones. */}
              <div className="mt-2">
                <SelectBar
                  select={snoozedSel}
                  total={snoozed.length}
                  actions={[
                    { label: t('todo.wake'), onClick: (ids) => void snooze(ids, undefined) },
                    // The phone app has no tick box to tick a sleeping one off.
                    { label: t('todo.mark_done_short'), onClick: (ids) => ids.forEach((id) => void setDone(id, true)) },
                    { label: t('todo.snooze'), onClick: (ids) => setSnoozing(ids) },
                    { label: t('sel.move'), onClick: moveTo.start },
                    { label: t('c.delete'), danger: true, onClick: (ids) => removeManyWithUndo(snoozed.filter((x) => ids.includes(x.id))) },
                  ]}
                />
              </div>
              {/* Asleep until their day: swipe right (or the hidden button)
                  wakes one now, left deletes it. */}
              <ColumnList id={snoozedId} className={`mt-2 ${doneCls}`} signature={columnSig(snoozed, folds)}>
                {snoozed.map((x) => (
                  <li key={x.id} className={itemClass(layout, doneLook)}>
                    {tickable(x, doneLook,
                    <SwipeItem
                      id={x.id}
                      name={x.title}
                      select={web ? undefined : snoozedSel}
                      left={actionSwipe('wake', t('todo.wake'), t('todo.wake_label', { title: x.title }), () => void snooze([x.id], undefined))}
                      right={deleteSwipe(x.title, () => removeWithUndo(x))}
                      focus={[
                        { label: t('todo.wake_label', { title: x.title }), onClick: () => void snooze([x.id], undefined) },
                        { label: t('todo.snooze_label', { title: x.title }), onClick: () => setSnoozing([x.id]) },
                        { label: t('todo.delete_label', { title: x.title }), onClick: () => removeWithUndo(x) },
                      ]}
                    >
                      <TodoRow todo={x} byId={byId} today={today} look={doneLook} />
                    </SwipeItem>,
                    true)}
                  </li>
                ))}
              </ColumnList>
            </SwipeGroup>
          )}
        </section>
      )}

      {done.length > 0 && (
        <section className="border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between gap-2">
            <LongPressButton
              onClick={() => setShowDone((v) => !v)}
              onLong={() => foldAsDefault(['done'], !showDone)}
              aria-expanded={showDone}
              aria-controls={doneId}
              className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-slate-500 transition-colors hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <svg
                viewBox="0 0 16 16"
                className={`h-3.5 w-3.5 transition-transform ${showDone ? 'rotate-90' : ''}`}
                fill="currentColor"
                aria-hidden
              >
                <path d="M6 3.5 10.5 8 6 12.5V3.5Z" />
              </svg>
              <span className="tabular-nums">{t('todo.done_count', { count: done.length })}</span>
            </LongPressButton>
            {/* The one under the shut drawer, named on the drawer's own line
                (James, 2026-12-15: "on the same line as done … a cleaner UI"). */}
            {!showDone && <span className="mr-auto text-xs text-slate-500">· {t('todo.most_recent')}</span>}
            {showDone && (
              <button type="button" className={btnSubtle} onClick={() => void clearDone()}>
                {t('todo.clear_done')}
              </button>
            )}
          </div>
          {/* The last one ticked off stays in sight, struck through, under
              the closed Done drawer's title (James, 2026-11-12: "so it can be
              easily reverted"; 2026-11-18: "move the recently done item
              beneath the done collapsible") — tap its box, or swipe right,
              to put it back. Open the drawer and it is simply the first of
              the done ones. */}
          {!showDone && (
            <SwipeGroup>
              <div className={`mt-2 ${doneBase} ${web ? 'bb-tick-peek' : ''}`}>
                <SwipeItem
                  id={done[0].id}
                  name={done[0].title}
                  left={actionSwipe('undone', t('todo.not_done'), t('todo.mark_undone', { title: done[0].title }), () => void setDone(done[0].id, false))}
                  right={deleteSwipe(done[0].title, () => removeWithUndo(done[0]))}
                  focus={[{ label: t('todo.delete_label', { title: done[0].title }), onClick: () => removeWithUndo(done[0]) }]}
                >
                  <TodoRow todo={done[0]} byId={byId} today={today} look={doneLook} />
                </SwipeItem>
              </div>
            </SwipeGroup>
          )}
          {showDone && (
            <SwipeGroup>
            <div className="mt-2">
              <SelectBar
                select={doneSel}
                total={done.length}
                actions={[
                  { label: t('todo.not_done'), onClick: (ids) => ids.forEach((id) => void setDone(id, false)) },
                  { label: t('sel.move'), onClick: moveTo.start },
                  { label: t('c.delete'), danger: true, onClick: (ids) => removeManyWithUndo(done.filter((x) => ids.includes(x.id))) },
                ]}
              />
            </div>
            <ColumnList id={doneId} className={`mt-2 ${doneCls}`} signature={columnSig(done, folds)}>
              {done.map((x) => (
                <li key={x.id} className={itemClass(layout, doneLook)}>
                  {/* Done ones swipe too: left deletes (with Undo), right
                      puts it back on the list. */}
                  {tickable(x, doneLook,
                  <SwipeItem
                    id={x.id}
                    select={web ? undefined : doneSel}
                    name={x.title}
                    left={actionSwipe('undone', t('todo.not_done'), t('todo.mark_undone', { title: x.title }), () => void setDone(x.id, false))}
                    right={deleteSwipe(x.title, () => removeWithUndo(x))}
                    focus={[{ label: t('todo.delete_label', { title: x.title }), onClick: () => removeWithUndo(x) }]}
                  >
                    <TodoRow todo={x} byId={byId} today={today} look={doneLook} />
                  </SwipeItem>,
                  true)}
                </li>
              ))}
            </ColumnList>
            </SwipeGroup>
          )}
        </section>
      )}

      {/* Then what the same search finds on the other tabs (James, 2026-11-18). */}
      {!openSel.selecting && !doneSel.selecting && !snoozedSel.selecting && !dailySel.selecting && <Elsewhere here="todos" query={query} />}

      {viewing && (
        <TodoPage
          key={`page-${viewing}`}
          id={viewing}
          onDone={(x) => {
            strikeDone(x)
          }}
        />
      )}
      {editing && <TodoForm key={editing} id={editing} />}
      {prioritising && (
        <QuadrantSheet
          count={prioritising.length}
          value={prioritising.length === 1 ? quadrantFor(todos, prioritising[0]) : undefined}
          onPick={(q) => {
            void setQuadrant(prioritising, q)
            setPrioritising(null)
          }}
          // Ticked when every one picked is ongoing; the sheet stays open so
          // the tick can be seen, and a tap off it closes it.
          ongoing={prioritising.every((id) => todos.find((x) => x.id === id)?.ongoing)}
          onOngoing={(on) => void setOngoing(prioritising, on)}
          onClose={() => setPrioritising(null)}
        />
      )}
      {snoozing && (
        <SnoozeSheet
          count={snoozing.length}
          today={today}
          current={snoozing.length === 1 ? todos.find((x) => x.id === snoozing[0])?.snoozedUntil : undefined}
          onPick={(until) => {
            void snooze(snoozing, until)
            setSnoozing(null)
          }}
          onClose={() => setSnoozing(null)}
        />
      )}
    </div>
  )
}

/**
 * The swipe's and the drag's jobs as plain buttons: hidden until focused, so
 * VoiceOver, TalkBack and the keyboard reach Move up, Move down, Pin and
 * Delete without a gesture.
 */
function RowActions({ todo, up, down, onDelete, onSelect, onSnooze, onPriority, onAddFirst }: { todo: Todo; up: string | null; down: string | null; onDelete: () => void; onSelect?: () => void; onSnooze: () => void; onPriority: () => void; onAddFirst?: () => void }) {
  const t = useT()
  const move = useTodoStore((s) => s.move)
  const setPinned = useTodoStore((s) => s.setPinned)
  return (
    <FocusActions
      actions={[
        ...(onSelect ? [{ label: t('nsel.select_label', { title: todo.title }), onClick: onSelect }] : []),
        ...(up ? [{ label: t('todo.move_up', { title: todo.title }), onClick: () => void move(todo.id, up, false) }] : []),
        ...(down ? [{ label: t('todo.move_down', { title: todo.title }), onClick: () => void move(todo.id, down, true) }] : []),
        {
          label: todo.pinnedAt ? t('todo.unpin_label', { title: todo.title }) : t('todo.pin_label', { title: todo.title }),
          onClick: () => void setPinned(todo.id, !todo.pinnedAt),
        },
        { label: t('todo.snooze_label', { title: todo.title }), onClick: onSnooze },
        { label: t('todo.priority_label', { title: todo.title }), onClick: onPriority },
        ...(onAddFirst ? [{ label: t('todo.group_first', { title: todo.title || t('c.untitled') }), onClick: onAddFirst }] : []),
        { label: t('todo.delete_label', { title: todo.title }), onClick: onDelete },
      ]}
    />
  )
}

/** A to-do the swipe's Add can give a first item: no items yet, not ticked off. */
const canAddFirst = (x: Todo) => x.items === undefined && !x.doneAt

/** What the tab is showing: one of the website's layouts, or the phone's grid. */
type Shown = TodoLayout | 'grid'
/** A to-do drawn as a card (bordered box) or as a row of a list. */
/**
 * To-do's View row, at the top of the tab (James, 2027-01-02): All · Deadline ·
 * Matrix · its own kinds (To buy) · +. One of them at a time. A tap on the
 * chosen one opens its own chip, as on Order by: Deadline's 1–9, and the pencil
 * that names the matrix's boxes or edits a kind. A double tap on All, Deadline
 * or Matrix makes it the one the tab opens on.
 */
function TodoViews({
  order,
  listOrder,
  kind,
  onKind,
  deadline,
  onRenameMatrix,
}: {
  order: ReturnType<typeof useOrder<TodoOrder>>
  listOrder: ListOrder
  kind: string | null
  onKind: (id: string | null) => void
  deadline: ReactNode
  onRenameMatrix: () => void
}) {
  const t = useT()
  const kinds = useTodoKinds()
  const hint = useScrollHint<HTMLDivElement>()
  const [openId, setOpenId] = useState<string | null>(null)
  // The kind's form: 'new', or the one being edited.
  const [form, setForm] = useState<string | null>(null)
  const boxes = isBoxView(order.order)
  const chosen = kind ?? (isBoxView(order.order) ? order.order : 'all')
  // A chip near the row's end opens its own past the edge: slide them into sight.
  const rowEl = useRef<HTMLDivElement | null>(null)
  const toggle = (id: string, madeDefault = false) => {
    const next = madeDefault || (chosen === id && openId === id) ? null : id
    setOpenId(next)
    if (next) revealInRowSoon(() => rowEl.current?.querySelector('.u-chip[aria-expanded="true"]')?.parentElement ?? null)
  }
  const pencil = (name: string, onClick: () => void) => (
    <ActionChip className="u-chip--quiet" onClick={onClick} aria-label={name} title={name} style={{ paddingTop: 0, paddingBottom: 0, minHeight: 28 }}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />
      </svg>
    </ActionChip>
  )
  const dot = (o: TodoOrder) => order.dv.isSet && order.dv.defaultView === o && <span aria-hidden className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-orange-400 align-middle" />
  const box = (o: (typeof BOX_VIEWS)[number], name: string, own: ReactNode) => (
    <span className="bb-ordergroup">
      <PickChip
        selected={chosen === o}
        {...order.dv.buttonProps(o, name)}
        aria-expanded={chosen === o ? openId === o : undefined}
        onClick={() => {
          toggle(o, order.pick(o))
          onKind(null)
        }}
      >
        {name}
        {dot(o)}
      </PickChip>
      {chosen === o && openId === o && own}
    </span>
  )
  const editing = kinds.find((x) => x.id === form) ?? null
  return (
    <div className="flex items-center gap-1.5">
      <span className="shrink-0 whitespace-nowrap text-xs text-slate-500">{t('routine.view')}</span>
      <div
        ref={(el) => {
          rowEl.current = el
          hint.ref(el)
        }}
        role="group"
        aria-label={t('routine.view')}
        data-swipe-x="row"
        className={`bb-orderrow -mr-1 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-1 py-0.5 ${hint.className}`}
        style={hint.style}
      >
        <PickChip
          selected={chosen === 'all'}
          {...order.dv.buttonProps(listOrder, t('tpl.all'))}
          onClick={() => {
            order.pick(listOrder)
            onKind(null)
            setOpenId(null)
          }}
        >
          {t('tpl.all')}
        </PickChip>
        {box('deadline', t('todo.deadline'), deadline)}
        {box('matrix', t('todo.order_matrix'), pencil(t('todo.matrix_rename'), onRenameMatrix))}
        {kinds.map((x) => (
          <span key={x.id} className="bb-ordergroup">
            <PickChip
              selected={chosen === x.id}
              aria-expanded={chosen === x.id ? openId === x.id : undefined}
              onClick={() => {
                if (boxes) order.pick(listOrder)
                onKind(x.id)
                toggle(x.id)
              }}
            >
              {x.name}
            </PickChip>
            {chosen === x.id && openId === x.id && pencil(t('todo.edit_label', { title: x.name }), () => setForm(x.id))}
          </span>
        ))}
        <ActionChip className="u-chip--quiet" aria-label={t('todo.kind_add')} title={t('todo.kind_add')} onClick={() => setForm('new')}>
          +
        </ActionChip>
      </div>
      {form !== null && (form === 'new' || editing) && (
        <TemplateForm
          key={form}
          todo
          template={editing}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            // A new one is shown straight away, ready to add to.
            if (form !== 'new') return
            if (boxes) order.pick(listOrder)
            onKind(id)
          }}
        />
      )}
    </div>
  )
}

type Look = 'card' | 'row'

/** The open (and done) list's own classes, per layout. */
/** Whether the Daily drawer is open, on this device (2026-11-20). */

/** The To-do tab's Order by (James, 2026-11-29), and its folded tag groups, per device. */
const TODO_ORDER_KEY = 'blackbook:todo-order'
const TODO_NAME_DESC_KEY = 'blackbook:todo-name-desc'
const TODO_GROUPS_SHUT_KEY = 'blackbook:todo-groups-shut'
const TODO_DATE_OLDEST_KEY = 'blackbook:todo-date-oldest'
const TODO_DEADLINE_LATEST_KEY = 'blackbook:todo-deadline-latest'
/**
 * Deadline and Matrix lay the list out in boxes, so they are on the View row
 * at the top (James, 2027-01-02: "they aren't just an order, more a custom
 * view"); the rest are the Order by row's. One stored choice holds them all,
 * so a default or a nav button set before then still opens the same thing.
 */
const LIST_ORDERS = ['yours', 'tag', 'name', 'date'] as const
type ListOrder = (typeof LIST_ORDERS)[number]
const BOX_VIEWS = ['deadline', 'matrix'] as const
const TODO_ORDERS = [...LIST_ORDERS, ...BOX_VIEWS] as const
type TodoOrder = (typeof TODO_ORDERS)[number]
const isBoxView = (o: TodoOrder): o is (typeof BOX_VIEWS)[number] => o === 'deadline' || o === 'matrix'
const UNTAGGED_GROUP = '~untagged'
/** The Ongoing block's add line, as `addingIn` names it. */
const ONGOING_ADD = 'block:ongoing'
/** A drag's target when it is a matrix box rather than a to-do. */
const QUADRANT_DROP = 'quadrant:'
/** Order by ▸ Deadline's drop targets: Today, This week, This month. */
const DEADLINE_DROP = 'deadline-box:'
type DueBox = 'day' | 'week' | 'month'
const DEADLINE_LOOK: Record<DeadlineBox, { emoji: string; box: string; text: string }> = {
  overdue: { emoji: '\u{23F0}', box: 'border-rose-500/40 bg-rose-500/5', text: 'text-rose-300' },
  week: { emoji: '\u{1F4C6}', box: 'border-sky-500/40 bg-sky-500/5', text: 'text-sky-300' },
  month: { emoji: '\u{1F5D3}\u{FE0F}', box: 'border-violet-500/40 bg-violet-500/5', text: 'text-violet-300' },
  later: { emoji: '\u{23F3}', box: 'border-slate-700 bg-slate-900/40', text: 'text-slate-300' },
}
const DEADLINE_NAME = { overdue: 'todo.overdue_box', week: 'routine.week', month: 'routine.month', later: 'todo.later_box' } as const

/**
 * Order by ▸ Deadline's chips under the search's Add line (James, 2026-12-15:
 * "treat quick tasks as due by end of [day/week/...]"): + Today, + This week,
 * + This month, each adding what was typed due by the end of it.
 */
function DuePick({ text, month, onPick }: { text: string; month: boolean; onPick: (box: DueBox) => void }) {
  const t = useT()
  const title = text.trim().replace(/\s+/g, ' ')
  if (!title) return null
  const chips: { box: DueBox; name: string; look: { box: string; text: string } }[] = [
    { box: 'day', name: t('routine.today'), look: TODAY_LOOK },
    { box: 'week', name: t('routine.week'), look: DEADLINE_LOOK.week },
    ...(month ? [{ box: 'month' as const, name: t('routine.month'), look: DEADLINE_LOOK.month }] : []),
  ]
  return (
    <div className="border-b border-slate-800 pb-5">
      <p className="mb-1.5 mt-1 text-xs font-medium text-slate-400">{t('todo.add_into_deadline')}</p>
      <div role="group" aria-label={t('todo.add_into_deadline')} className={`grid max-w-sm gap-1.5 ${chips.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {chips.map((c) => (
          <button
            key={c.box}
            type="button"
            onClick={() => onPick(c.box)}
            aria-label={t('todo.add_into', { title, box: c.name })}
            className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:brightness-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${c.look.box} ${c.look.text}`}
          >
            <span aria-hidden className="text-base font-semibold leading-none">+</span>
            <span className="truncate">{c.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Each matrix box's look: an emoji, and a tint on its frame and name. Orange
 * (the suite's accent) for Do first; never red, which means something is wrong.
 */
/**
 * The four boxes in small, laid out as the matrix is (urgent on the left,
 * important on top), under the search's Add line: one tap adds what was
 * typed into that box.
 */
function QuadrantPick({ text, onPick }: { text: string; onPick: (box: Quadrant) => void }) {
  const t = useT()
  const mx = useMatrixLabels()
  const title = text.trim().replace(/\s+/g, ' ')
  if (!title) return null
  return (
    // Each reads "+ Plan" (James, 2026-12-15: "make it more obvious … that you
    // are choosing to put it straight into that category"), and a line under
    // them keeps them apart from the results.
    <div className="border-b border-slate-800 pb-5">
    <p className="mb-1.5 mt-1 text-xs font-medium text-slate-400">{t('todo.add_into_matrix')}</p>
    <div role="group" aria-label={t('todo.add_into_matrix')} className="grid max-w-sm grid-cols-2 gap-1.5">
      {QUADRANTS.map((q) => {
        const lk = QUADRANT_LOOK[q]
        return (
          <button
            key={q}
            type="button"
            onClick={() => onPick(q)}
            aria-label={t('todo.add_into', { title, box: mx.box(q) })}
            title={mx.note(q)}
            className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:brightness-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${lk.box} ${lk.text}`}
          >
            <span aria-hidden className="text-base font-semibold leading-none">+</span>
            <span className="truncate">{mx.box(q)}</span>
          </button>
        )
      })}
    </div>
    </div>
  )
}

/**
 * A line to type a to-do into: Return adds it and the line stays in the field
 * for the next one. The Today block's, and the Routines tab's.
 */
export function QuickAddLine({
  name,
  iconClass,
  web,
  focus = false,
  onLeave,
  onAdd,
  placeholder,
}: {
  name: string
  iconClass: string
  web: boolean
  /** Its words: "Type a to-do and press Return" unless given (the Routines tab's). */
  placeholder?: string
  /** Opened by a swipe: in the field at once, keyboard up. */
  focus?: boolean
  /** Left with nothing typed: the phone puts the line away again. */
  onLeave?: () => void
  onAdd: (title: string) => void
}) {
  const t = useT()
  const [text, setText] = useState('')
  const add = () => {
    const title = text.trim().replace(/\s+/g, ' ')
    if (!title) return
    onAdd(title)
    setText('')
  }
  return (
    <div className="relative mt-1.5">
      <svg viewBox="0 0 24 24" aria-hidden="true" className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${iconClass}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
      <input
        type="text"
        enterKeyHint="enter"
        autoComplete="off"
        value={text}
        aria-label={`${placeholder ?? t('todo.q_add')}: ${name}`}
        placeholder={placeholder ?? t('todo.q_add')}
        autoFocus={focus}
        onBlur={() => {
          if (!text.trim()) onLeave?.()
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            add()
          }
        }}
        className={`w-full rounded-xl border border-dashed border-slate-700 bg-transparent py-2 pl-9 pr-3 text-slate-100 placeholder:text-slate-500 focus:border-solid focus:border-orange-500 focus:outline-none ${web ? 'text-sm' : 'text-[16px]'}`}
      />
    </div>
  )
}

/**
 * A block's tint as a solid colour, for the title's sliding layer: the swipe's
 * button sits behind it, so it must not show through. `bg-amber-400/5` on the
 * page ground becomes that mix.
 */
export function opaqueTint(box: string): string {
  const m = /\bbg-([a-z]+-\d+)\/(\d+)\b/.exec(box)
  return m ? `color-mix(in srgb, var(--color-${m[1]}) ${m[2]}%, var(--color-slate-950))` : 'var(--color-slate-950)'
}

/** The Ongoing block above the list: pinned-looking, apart from the four boxes. */
const ONGOING_LOOK = { emoji: '\u{1F4CC}', box: 'border-emerald-500/40 bg-emerald-500/5', text: 'text-emerald-300' }
/** The Today block under it, and the same block once today is clear: Prepare for tomorrow. */
const TODAY_LOOK = { emoji: '\u{2600}\u{FE0F}', box: 'border-amber-400/40 bg-amber-400/5', text: 'text-amber-300' }
const TOMORROW_LOOK = { emoji: '\u{1F319}', box: 'border-indigo-400/40 bg-indigo-400/5', text: 'text-indigo-300' }


/** The box one to-do is in, for the Priority sheet's lit choice. */
function quadrantFor(todos: Todo[], id: string): Quadrant | undefined {
  const x = todos.find((t) => t.id === id)
  return x && isSorted(x) ? quadrantOf(x) : undefined
}

/**
 * Tag groups folded before they joined lib/folds (one day, 2026-11-29) kept
 * their own key: carried over once, then the old key goes.
 */
function migrateShutGroups() {
  try {
    const raw = localStorage.getItem(TODO_GROUPS_SHUT_KEY)
    if (raw == null) return
    const v = JSON.parse(raw)
    const keys = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
    if (keys.length) setFolds(keys.map((k) => TAG_FOLD_PREFIX + k), true)
    localStorage.removeItem(TODO_GROUPS_SHUT_KEY)
  } catch {
    /* private mode: nothing was kept */
  }
}

const groupKey = (g: TodoGroup) => g.tag?.id ?? UNTAGGED_GROUP
/** A tag group's id in lib/folds, apart from the to-do ids folded there. */
const TAG_FOLD_PREFIX = 'tag-group:'
const tagFoldId = (g: TodoGroup) => TAG_FOLD_PREFIX + groupKey(g)

function listClass(layout: Shown): string {
  switch (layout) {
    case 'grid':
      return 'grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3'
    case 'columns':
      // Newspaper columns: the order runs down the first, then the next. The
      // phone app's tablet (no sidebar) splits sooner: an iPad upright has two.
      return phoneScreens() ? 'gap-x-8 min-[700px]:columns-2 xl:columns-3' : 'gap-x-8 lg:columns-2 2xl:columns-3'
    case 'cards':
      return 'gap-2 sm:columns-2 xl:columns-3'
    default:
      return 'max-w-4xl'
  }
}

/**
 * What a list's columns are split from (ColumnList): the to-dos in their
 * order and everything drawn in them, and which groups are folded. Nothing a
 * hover or a drag changes.
 */
function columnSig(list: Todo[], folds: Folds): string {
  return JSON.stringify(
    list.map((x) => [x.id, x.title, x.details, x.due, x.tagIds, x.doneAt, x.pinnedAt, x.snoozedUntil, x.items?.map((i) => [i.title, i.doneAt]), folds.has(x.id)]),
  )
}

/** One item's own classes: a row's rule under it, a column's no-split. */
function itemClass(layout: Shown, look: Look): string {
  if (look === 'row') return `border-b border-slate-800/70 ${layout === 'columns' ? 'break-inside-avoid' : ''}`
  return layout === 'cards' ? 'mb-2 break-inside-avoid' : ''
}

/**
 * The website's layout buttons, above the list (James, 2026-11-18). A tap
 * shows that layout; a double tap makes it the one the tab opens on, marked
 * with a dot — the suite's view-button rule (BRANDING.md, Jukebox's tabs).
 * Hidden on a narrow window, where every layout is one column anyway; in the
 * phone app, on a tablet only (TodoView doesn't draw them on a phone).
 */
/**
 * Fold every group on show shut, or open them all (owner, 2026-11-23: "have a
 * collapse / open all button"): Collapse all while any is open, Open all once
 * every one is folded. Only while there is a group to fold.
 */
/**
 * Collapse all, in four steps (James, 2026-12-15: "go first by opening
 * categories and then opening the grouped tasks inside category then closing
 * grouped tasks then categories"). It shows the next step, its own icon and
 * position dots (BRANDING ▸ Chips); a step with nothing to do is passed over,
 * and with no grouped to-dos it is just open / close the categories. A long
 * press makes the step's open or shut the default for that kind of fold.
 */
const FOLD_STEPS = ['open_cats', 'open_groups', 'close_groups', 'close_cats'] as const
type FoldStep = (typeof FOLD_STEPS)[number]
const FOLD_STEP_NAME = { open_cats: 'todo.fold_open_cats', open_groups: 'todo.fold_open_groups', close_groups: 'todo.fold_close_groups', close_cats: 'todo.fold_close_cats' } as const
const FOLD_STEP_ICON: Record<FoldStep, string> = {
  open_cats: 'm4.5 6 3.5-3.5L11.5 6M4.5 10 8 13.5 11.5 10',
  open_groups: 'M2.5 3.5h11M5.5 7.5h8M5.5 11.5h8M3 7.5h.01M3 11.5h.01',
  close_groups: 'M2.5 4h11M2.5 8h11M2.5 12h11',
  close_cats: 'm4.5 2.5 3.5 3.5 3.5-3.5M4.5 13.5 8 10l3.5 3.5',
}
let foldStepAt = 0

/**
 * Routines uses it too (James, 2026-12-17: "Have the open / collapse button
 * next to the search bar in routine as per todo"), with `noDefault`: there a
 * press and hold sets nothing, since how Routines' folds start is under review.
 */
/**
 * `openCats`, when given, is what Open all opens (Routines, James 2026-12-18:
 * a block with nothing left to do stays shut); Collapse all still shuts `cats`.
 */
export function FoldAllButton({ cats, openCats, groups, noDefault = false }: { cats: string[]; openCats?: string[]; groups: string[]; noDefault?: boolean }) {
  const t = useT()
  const kit = usePhoneKit()
  const folds = useFolds()
  const [, bump] = useState(0)
  const ids = (st: FoldStep) => (st === 'open_cats' ? (openCats ?? cats) : st === 'close_cats' ? cats : groups)
  const shut = (st: FoldStep) => st.startsWith('close')
  // Steps that apply here at all, and of them the next one that would change something.
  const steps = FOLD_STEPS.filter((st) => ids(st).length > 0)
  if (steps.length === 0) return null
  const does = (st: FoldStep) => ids(st).some((id) => folds.has(id) !== shut(st))
  let at = steps.findIndex((st) => FOLD_STEPS.indexOf(st) >= foldStepAt % FOLD_STEPS.length)
  if (at < 0) at = 0
  for (let i = 0; i < steps.length && !does(steps[at]); i++) at = (at + 1) % steps.length
  const step = steps[at]
  const name = t(FOLD_STEP_NAME[step])
  const onClick = () => {
    setFolds(ids(step), shut(step))
    foldStepAt = FOLD_STEPS.indexOf(step) + 1
    bump((n) => n + 1)
  }
  const inner = (
    <>
      <svg viewBox="0 0 16 16" className="u-chip__icon h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={FOLD_STEP_ICON[step]} />
      </svg>
      {!kit && name}
      {/* Along the chip's bottom edge, not after the label (James,
          2026-12-15: "quite wide in this case"): they add no width. */}
      {steps.length > 1 && <CycleDots at={at} of={steps.length} edge />}
    </>
  )
  const cls = `u-chip u-chip--quiet bb-chip-tall${kit ? ' bb-iconchip' : ''}`
  if (noDefault)
    return (
      <button type="button" onClick={onClick} className={cls} aria-label={kit ? name : undefined} title={kit ? name : undefined}>
        {inner}
      </button>
    )
  return (
    <LongPressButton
      onClick={onClick}
      onLong={() => foldAsDefault([...new Set(ids(step).map(kindOf))], shut(step))}
      // Secondary, so the quiet chip: slanted, a plain hairline, no orange
      // corner (James, 2026-12-14: "a more subdued style"). In the phone app
      // the icon and dots alone (James, 2026-12-14: "does it even need the
      // words on the mobile apps"); the name stays for VoiceOver and as the tooltip.
      className={cls}
      aria-label={kit ? name : undefined}
      title={kit ? name : undefined}
    >
      {inner}
    </LongPressButton>
  )
}

function LayoutButtons({ value, dv, onChange }: { value: TodoLayout; dv: UseDefaultView<TodoLayout>; onChange: (v: TodoLayout) => void }) {
  const t = useT()
  return (
    <div role="group" aria-label={t('todo.layout')} className="bb-chipstrip hidden items-center min-[700px]:inline-flex">
      {TODO_LAYOUTS.map((v) => {
        const name = layoutName(t, v)
        const on = value === v
        return (
          <button
            key={v}
            type="button"
            {...dv.buttonProps(v, name)}
            aria-label={name}
            aria-pressed={on}
            onClick={() => {
              dv.tap(v)
              onChange(v)
            }}
            className="u-chip u-chip--pick bb-chip-tall bb-iconchip"
          >
            <LayoutIcon kind={v} />
            {dv.defaultView === v && <span aria-hidden className="absolute bottom-0.5 h-1 w-1 rounded-full bg-orange-400" />}
          </button>
        )
      })}
    </div>
  )
}

function layoutName(t: ReturnType<typeof useT>, v: TodoLayout): string {
  return t(`todo.layout_${v}` as const)
}

/** Each layout's picture, drawn small: what the list will look like. */
function LayoutIcon({ kind }: { kind: TodoLayout }) {
  const p = {
    list: 'M3 4h10M3 8h10M3 12h10',
    columns: 'M2 4h5M2 8h5M2 12h5M9 4h5M9 8h5M9 12h5',
    cards: 'M2.5 2.5h5v6h-5zM2.5 11h5v2.5h-5zM9.5 2.5h4v3h-4zM9.5 8h4v5.5h-4z',
    detail: 'M2 4h4M2 8h4M2 12h4M8.5 2.5h5.5v11H8.5z',
    lanes: 'M2 4h4M2 8h4M2 12h4M8.5 2.5h5.5v4.5H8.5zM8.5 9.5h5.5v4H8.5z',
  }[kind]
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={p} />
    </svg>
  )
}

/**
 * List and detail: the picked to-do in full beside the list — every line of
 * its details, its group's items to tick, and Edit for the form.
 */
function TodoDetail({ todo, byId, today, onSnooze, firstOpen = false, onFirstDone }: { todo: Todo; byId: Map<string, Tag>; today: ReturnType<typeof todayParts>; onSnooze: () => void; firstOpen?: boolean; onFirstDone?: () => void }) {
  const t = useT()
  const setDone = useTodoStore((s) => s.setDone)
  const edit = useTodoStore((s) => s.edit)
  const chips = todo.tagIds.map((id) => byId.get(id)).filter((x): x is Tag => Boolean(x) && !isList(x!))
  const days = todo.due ? daysUntil(todo.due, today) : null
  const progress = groupProgress(todo)
  // Its first sub-task's box is open (the row's +): drawn as an empty group.
  const shown = firstOpen && todo.items === undefined
  const grouped = todo.items !== undefined || shown
  const title = todo.title || t('c.untitled')
  const kind = useKindOf(todo)
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={false}
          aria-label={t('todo.mark_done', { title: todo.title })}
          onClick={() => void setDone(todo.id, true)}
          className="-m-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
        >
          <Tick on={false} />
        </button>
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="break-words text-lg font-semibold leading-snug text-slate-100">
            {todo.pinnedAt && <PinMark />}
            {title}
          </h2>
          {todo.due && (
            <p className={`text-sm font-medium tabular-nums ${days! < 0 ? 'text-rose-300' : days! <= 1 ? 'text-orange-300' : 'text-slate-400'}`}>
              {dueLabel(todo.due, today)}
            </p>
          )}
          {chips.length > 0 && (
            <div className="u-chips" data-u-density="regular">
              {chips.map((c) => (
                <TagChip key={c.id} name={c.name} colour={c.colour} pattern={c.pattern} />
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className={btnGhost} onClick={onSnooze} aria-label={t('todo.snooze_label', { title })}>
            {t('todo.snooze')}
          </button>
          <button type="button" className={btnGhost} onClick={() => edit(todo.id)} aria-label={t('todo.edit_label', { title })}>
            {t('todo.edit')}
          </button>
        </div>
      </div>
      {kind && <div className="mt-4"><FieldValues note={todo} template={kind} /></div>}
      {todo.details && <FormattedText text={todo.details} className="mt-4 text-sm leading-relaxed text-slate-300" onTick={(off) => void useTodoStore.getState().patch(todo.id, { details: toggleTick(todo.details, off) })} />}
      <PhotoStrip owner={photoOwner('todo', todo.id)} name={title} className="mt-4" />
      {grouped && (
        <div className="mt-4 border-t border-slate-800 pt-3">
          {progress && progress.count > 0 && (
            <p className="mb-1 px-2 text-xs font-medium tabular-nums text-slate-500">{t('todo.group_count', { done: progress.done, count: progress.count })}</p>
          )}
          <GroupItems todo={shown ? { ...todo, items: [] } : todo} first={firstOpen ? () => onFirstDone?.() : undefined} />
        </div>
      )}
      {!todo.details && !grouped && !todo.fields && <p className="mt-4 text-sm text-slate-500">{t('todo.detail_empty')}</p>}
    </div>
  )
}

/** In View ▸ that kind; with none chosen, every to-do is. */
const ofKind = (todo: Todo, kindId: string | undefined) => !kindId || todo.templateId === kindId

/** The to-do's own kind (To buy), if the book still has it. */
function useKindOf(todo: Todo | undefined) {
  return useNoteStore((s) => (todo?.templateId ? s.templates.find((x) => x.id === todo.templateId) : undefined))
}

/** The pin before a pinned to-do's name. */
function PinMark() {
  const t = useT()
  return (
    <span className="mr-1.5 inline-block align-[-2px] text-orange-400" title={t('todo.pinned')}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9 3h6l-1 6 3 3H7l3-3-1-6ZM12 12v9" />
      </svg>
      <span className="sr-only">{t('todo.pinned')}</span>
    </span>
  )
}

function TodoRow({
  todo,
  byId,
  today,
  look = 'card',
  lifted = false,
  current = false,
  brief = false,
  onOpen,
  onTouchStart,
  onGripDown,
  onAddFirst,
  onStrike,
  firstOpen = false,
  onFirstDone,
  extra,
}: {
  todo: Todo
  byId: Map<string, Tag>
  today: ReturnType<typeof todayParts>
  /** A bordered card (the phone, Cards, Two lanes' right side) or a list row. */
  look?: Look
  lifted?: boolean
  /** List and detail: this is the one shown in full. */
  current?: boolean
  /** List and detail: a group's items stay in the pane, its count in the row. */
  brief?: boolean
  /** In place of opening the form (List and detail picks it; a double click still edits). */
  onOpen?: () => void
  onTouchStart?: (e: ReactTouchEvent) => void
  onGripDown?: (e: React.PointerEvent) => void
  /**
   * A + beside the grip that starts its sub-tasks (James, 2026-12-22). Only a
   * to-do with none has it: a group has its own + under its items.
   */
  onAddFirst?: () => void
  /**
   * The phone app: a swipe to the right along it strikes it through, and
   * letting go past the end ticks it off (this is called). Absent where the
   * swipe right is that list's own action (Wake, Not done).
   */
  onStrike?: () => void
  /**
   * The swipe's Add (James, 2026-12-14: swipe left shows Delete at the edge
   * and a + beside it): a to-do with no items draws as an empty group with
   * its first item's box open and focused; `onFirstDone` as that box closes.
   */
  firstOpen?: boolean
  onFirstDone?: () => void
  extra?: ReactNode
}) {
  const t = useT()
  const setDone = useTodoStore((s) => s.setDone)
  // The phone app has no tick box on a to-do (James, 2026-11-26): the swipe
  // (onStrike), the hold's select bar or Fine-tune ticks it off. The box
  // stays in the page, visually hidden, for VoiceOver and TalkBack.
  const noTick = phoneScreens()
  const strike = useStrike(onStrike)
  const photoCount = usePhotoStore((s) => s.counts[photoOwner('todo', todo.id)] ?? 0)
  const edit = useTodoStore((s) => s.edit)
  const view = useTodoStore((s) => s.view)
  const done = todo.doneAt !== undefined
  const chips = todo.tagIds.map((id) => byId.get(id)).filter((t): t is Tag => Boolean(t) && !isList(t!))
  const days = todo.due ? daysUntil(todo.due, today) : null
  const progress = groupProgress(todo)
  // Its kind's values on a line of their own (To buy: the price · the site).
  const brieflyText = fieldBrief(todo, useKindOf(todo), t.locale)
  // A group's items have tick boxes of their own, and a button cannot hold
  // them: the card is drawn by the box around both, the items under the button.
  // An empty group is drawn as one too, so its "Add an item" row is there.
  const shown = firstOpen && todo.items === undefined && !brief && !done
  const grouped = (todo.items !== undefined || shown) && !brief
  const [stored, setFolded] = useFolded(todo.id)
  // Nothing to fold away: no count, and the add row stays in sight.
  // Nor while its first items are being typed, whatever the default fold is.
  const folded = stored && Boolean(progress?.count) && !firstOpen
  const edge = lifted ? 'border-orange-400 shadow-2xl' : 'border-slate-800'
  const row = look === 'row'
  // Its pastel (lib/tint.ts), on whatever draws the card: the box round a
  // group and its items, else the card's button.
  const tinted = tintProps(todo.tint, chips)
  const countText = brief && progress && progress.count > 0 && (
    <span className="text-xs font-medium tabular-nums text-slate-500">{t('todo.group_count', { done: progress.done, count: progress.count })}</span>
  )
  // Kept to one line (James, 2026-11-18: "do best to keep things on one
  // line … the due date could be a clock emoji and X day(s)"): ⏰ and the
  // days, the tags as their dots (TagDot opens out to the name on hover, and
  // says it on a long press), all on the name's line. The full deadline is
  // what a screen reader hears.
  const dueText = todo.due && !done && (
    <span
      title={dueLabel(todo.due, today)}
      className={`whitespace-nowrap text-xs font-medium tabular-nums ${days! < 0 ? 'text-rose-300' : days! <= 1 ? 'text-orange-300' : 'text-slate-400'}`}
    >
      <span aria-hidden>⏰ {dueShort(todo.due, today)}</span>
      <span className="sr-only">{dueLabel(todo.due, today)}</span>
    </span>
  )
  // 💤 and the day it wakes, while it is asleep.
  const sleepText = isSnoozed(todo, today) && (
    <span className="whitespace-nowrap text-xs font-medium tabular-nums text-sky-300">
      <span aria-hidden>💤 {shortDate(todo.snoozedUntil!, today)}</span>
      <span className="sr-only">{t('todo.snoozed_until', { date: shortDate(todo.snoozedUntil!, today) })}</span>
    </span>
  )
  const dots = chips.length > 0 && (
    <span className="flex flex-wrap items-center justify-end">
      {chips.map((t) => (
        <TagDot key={t.id} name={t.name} colour={t.colour} pattern={t.pattern} />
      ))}
    </span>
  )
  // The website: a click on the name's words types in it, in place (James,
  // 2026-11-26: "clicking the title edits it in place"); a click anywhere
  // else on the card still opens it. Return or leaving the box saves, Escape
  // keeps the old name, and a blank name is not saved. The phone app's tap
  // still opens the to-do (a keyboard on every tap would be in the way).
  const rename = useTodoStore((s) => s.rename)
  const inPlace = !phoneScreens()
  const [titleText, setTitleText] = useState<string | null>(null)
  const titleBox = useRef<HTMLTextAreaElement | null>(null)
  const titleDone = useRef(false)
  const startTitle = () => {
    titleDone.current = false
    flushSync(() => setTitleText(todo.title))
    const el = titleBox.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }
  const finishTitle = (save: boolean) => {
    if (titleDone.current || titleText === null) return
    titleDone.current = true
    const text = titleText
    setTitleText(null)
    if (save) void rename(todo.id, text)
  }
  const name = (
    <span className={`min-w-0 flex-1 break-words font-semibold text-slate-100 ${done ? 'line-through decoration-slate-500' : ''}`}>
      {todo.pinnedAt && !done && <PinMark />}
      <span data-title={inPlace ? '' : undefined} className={inPlace ? 'cursor-text' : undefined} style={strike.style}>
        {todo.title || t('c.untitled')}
      </span>
    </span>
  )
  // A group's fold sits at the end of its name's line, as a button of its own
  // beside the card's (a button cannot hold one); the name's button leaves it
  // the room.
  const plus = onAddFirst && !shown && !done
  const foldRoom =
    grouped && progress?.count
      ? onGripDown ? 'pr-[6.5rem]' : 'pr-[4.5rem]'
      : onGripDown
        ? plus ? 'pr-9 sm:pr-[4.25rem]' : 'pr-9'
        : `${row ? 'pr-2' : 'pr-3.5'} ${plus ? 'sm:pr-10' : ''}`

  return (
    // The tick box is a SIBLING of the card button, never inside it — a button
    // in a button is invalid HTML (see ContactRow).
    // A card opens the to-do: the suite's Orbit corner on the website
    // (BRANDING.md → Boxes, A), on the button, or on the box round a group's
    // button and its items. List rows stay plain.
    <div
      className={`relative ${row ? (lifted ? 'rounded-lg bg-slate-900 shadow-2xl ring-1 ring-orange-400' : '') : `h-full ${grouped ? `${orbitRow} flex flex-col border bg-slate-900 p-0 ${edge}` : ''}`} ${grouped ? tinted.className : ''}`}
      style={grouped ? tinted.style : undefined}
      onTouchStart={(e) => {
        strike.start(e)
        onTouchStart?.(e)
      }}
      onTouchMove={strike.move}
      onTouchEnd={strike.end}
      onTouchCancel={strike.cancel}
    >
      {titleText !== null ? (
        // The name, open for typing where it was: the card's own box, with a
        // text box in place of the name (a box cannot sit inside a button).
        <div
          onTouchStart={(e) => e.stopPropagation()}
          className={
            row
              ? `flex w-full flex-col gap-0.5 rounded-lg py-1 pl-11 ${foldRoom}`
              : `flex w-full flex-col gap-0.5 ${grouped ? 'rounded-xl' : orbitRow} py-1.5 pl-12 ${foldRoom} ${grouped ? '' : `h-full border bg-slate-900 ${edge}`}`
          }
        >
          <GrowingTextarea
            textareaRef={titleBox}
            rows={1}
            className={`${inputCls} resize-none py-1 font-semibold leading-snug`}
            value={titleText}
            aria-label={t('todo.title_in_place', { title: todo.title || t('c.untitled') })}
            enterKeyHint="done"
            onChange={(e) => setTitleText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                finishTitle(false)
                return
              }
              // Return saves; a to-do's name is one line.
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
              e.preventDefault()
              finishTitle(true)
            }}
            onBlur={() => finishTitle(true)}
          />
          {todo.details && <span className="line-clamp-1 break-words px-0.5 text-sm text-slate-400">{plainFormat(todo.details)}</span>}
        </div>
      ) : (
      <button
        type="button"
        onClick={(e) => {
          if (inPlace && (e.target as HTMLElement).closest('[data-title]')) {
            if (onOpen) onOpen()
            startTitle()
            return
          }
          if (onOpen) onOpen()
          else view(todo.id)
        }}
        onDoubleClick={onOpen ? () => edit(todo.id) : undefined}
        aria-current={current || undefined}
        onKeyDown={(e) => {
          // Alt+↑ / Alt+↓: the keyboard's drag.
          if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
          const li = (e.currentTarget.closest('li[data-todo]') as HTMLElement | null)
          const sib = (e.key === 'ArrowUp' ? li?.previousElementSibling : li?.nextElementSibling) as HTMLElement | null
          if (!sib?.dataset.todo) return
          e.preventDefault()
          void useTodoStore.getState().move(todo.id, sib.dataset.todo, e.key === 'ArrowDown')
          requestAnimationFrame(() => (document.querySelector(`li[data-todo="${todo.id}"] button`) as HTMLElement | null)?.focus())
        }}
        className={`${grouped ? '' : tinted.className} ${
          row
            ? `flex w-full flex-col gap-0.5 rounded-lg py-2 ${noTick ? 'pl-3' : 'pl-11'} ${foldRoom} text-left transition-colors hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                current ? 'bg-slate-800' : ''
              } ${done ? 'opacity-60' : ''}`
            : `flex w-full flex-col gap-0.5 ${grouped ? 'rounded-xl' : orbitRow} py-2.5 ${noTick ? 'pl-4' : 'pl-12'} ${foldRoom} text-left transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                done ? 'opacity-60' : ''
              } ${grouped ? (folded ? '' : 'rounded-b-none') : `h-full border bg-slate-900 hover:border-slate-700 ${edge}`}`
        }`}
        {...(grouped ? {} : { style: tinted.style })}
      >
        {/* The name, and on its right the deadline and the tags' dots; the
            details' first line under it. */}
        <span className={`flex items-center gap-2.5 ${row ? '' : 'min-h-[24px]'}`}>
          {name}
          {(sleepText || dueText || dots || countText || photoCount > 0) && (
            <span className="flex shrink-0 items-center justify-end gap-x-2">
              {photoCount > 0 && (
                // A plain mark (the card is a button): its photos are in the form.
                <span className="inline-flex items-center gap-0.5 text-xs tabular-nums text-slate-500" title={t('photo.show', { count: photoCount, name: todo.title || t('c.untitled') })}>
                  <CameraIcon className="h-3.5 w-3.5" />
                  {photoCount}
                </span>
              )}
              {countText}
              {sleepText}
              {dueText}
              {dots}
            </span>
          )}
        </span>
        {brieflyText && <span className="line-clamp-1 break-words text-sm tabular-nums text-slate-300">{brieflyText}</span>}
        {todo.details && <span className="line-clamp-1 break-words text-sm text-slate-400">{plainFormat(todo.details)}</span>}
      </button>
      )}
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? t('todo.mark_undone', { title: todo.title }) : t('todo.mark_done', { title: todo.title })}
        onClick={() => void setDone(todo.id, !done)}
        className={
          noTick
            ? 'sr-only'
            : `absolute left-1.5 ${row ? 'top-0' : 'top-0.5'} flex h-10 w-10 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`
        }
      >
        <Tick on={done} />
      </button>
      {grouped && progress && progress.count > 0 && (
        // The group's count is also its fold (James, 2026-11-11: "when there's
        // a grouped todo make it collapsible"), on the name's line since
        // 2026-11-18 ("the groups could just have the chevron on title line").
        // Remembered on this device.
        <LongPressButton
          aria-expanded={!folded}
          aria-label={t(folded ? 'todo.group_show' : 'todo.group_hide', { title: todo.title || t('c.untitled') })}
          onClick={() => setFolded(!folded)}
          onLong={() => foldAsDefault(['group'], folded)}
          // Its own long press, not the card's hold (which selects).
          onTouchStart={(e) => e.stopPropagation()}
          className={`absolute ${row ? 'top-0' : 'top-0.5'} ${onGripDown ? 'right-9' : 'right-1.5'} flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-medium tabular-nums text-slate-500 hover:bg-slate-800 hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${done ? 'opacity-60' : ''}`}
        >
          {progress.done}/{progress.count}
          <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 shrink-0 transition-transform ${folded ? '-rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m4 6 4 4 4-4" />
          </svg>
        </LongPressButton>
      )}
      {grouped && !folded && (
        <GroupItems todo={shown ? { ...todo, items: [] } : todo} indent={row} first={firstOpen ? () => onFirstDone?.() : undefined} />
      )}
      {plus && (
        // Where the grip is, so not on a phone's width: the swipe has Add
        // there. Out of the tab order, as RowActions has the same job by name.
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          title={t('todo.add_subtasks')}
          // Keeps a box open above from closing on the press, which would move
          // this out from under the pointer; addFirst closes it.
          onMouseDown={(e) => e.preventDefault()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={onAddFirst}
          className={`absolute ${onGripDown ? 'right-8' : 'right-1'} hidden h-10 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-800 hover:text-slate-200 sm:flex [&>svg]:h-4 [&>svg]:w-4 ${
            row ? 'top-0' : 'top-1/2 -translate-y-1/2'
          }`}
        >
          <PlusIcon />
        </button>
      )}
      {/* The website's drag handle (mouse); a touch screen holds the row instead. */}
      {onGripDown && !done && (
        <span
          aria-hidden
          onPointerDown={onGripDown}
          // A card with sub-tasks keeps it on the name's line, by its count,
          // clear of the sub-tasks' own grips (2026-12-21).
          className={`bb-grip absolute right-1 hidden w-7 cursor-grab items-center justify-center rounded-md text-slate-500 hover:bg-slate-800 hover:text-slate-200 sm:flex ${
            row ? 'top-0 h-10' : grouped ? 'top-0.5 h-10' : 'top-1/2 h-10 -translate-y-1/2'
          }`}
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
            <circle cx="5.5" cy="4" r="1.2" /><circle cx="10.5" cy="4" r="1.2" />
            <circle cx="5.5" cy="8" r="1.2" /><circle cx="10.5" cy="8" r="1.2" />
            <circle cx="5.5" cy="12" r="1.2" /><circle cx="10.5" cy="12" r="1.2" />
          </svg>
        </span>
      )}
      {extra}
    </div>
  )
}

/**
 * A group's items, each with its own tick box, under the group's card
 * (2026-10-30). Ticking the last one ticks the group off.
 */
function GroupItems({ todo, indent = false, first }: { todo: Todo; indent?: boolean; first?: () => void }) {
  const putItemBack = useTodoStore((s) => s.putItemBack)
  const moveItem = useTodoStore((s) => s.moveItem)
  // An item rubbed out in place goes at once, with Undo for a few seconds,
  // as a swiped-away to-do does.
  const undo = useUndo<{ item: TodoItem; at: number }>(({ item, at }) => putItemBack(todo.id, item, at))
  // Hold and drag a sub-task into a new place (James, 2026-12-21). Its own
  // attribute per group, so it lands only among its own group's items.
  const attr = `item-${todo.id}`
  // A hold let go unmoved opens that item for typing, inside the touch so
  // iOS raises the keyboard: each row leaves its opener here.
  const openers = useRef(new Map<string, () => void>())
  const { drag, gripDown, lift } = useListDrag(
    attr,
    (id, targetId, after) => void moveItem(todo.id, id, targetId, after),
    (id) => openers.current.get(id)?.(),
  )
  const items = todo.items!
  return (
    // A list row's items sit under its name, not under its tick box.
    <ul className={`space-y-0.5 pb-2 ${indent ? 'pl-9 pr-1.5' : 'px-1.5'} ${todo.doneAt ? 'opacity-60' : ''}`}>
      {items.map((item, at) => (
        <ItemRow
          key={item.id}
          todo={todo}
          item={item}
          compact={indent}
          onRemoved={() => undo.deleted({ item, at })}
          drag={{
            attr,
            className: dropClass(drag, item.id),
            lifted: drag?.id === item.id ? drag : null,
            lift: (x, y) => lift(item.id, x, y),
            grip: items.length > 1 ? gripDown(item.id) : undefined,
            opener: (open) => (open ? openers.current.set(item.id, open) : openers.current.delete(item.id)),
            // Alt+↑ / Alt+↓, the keyboard's drag.
            up: at > 0 ? () => void moveItem(todo.id, item.id, items[at - 1].id, false) : undefined,
            down: at < items.length - 1 ? () => void moveItem(todo.id, item.id, items[at + 1].id, true) : undefined,
          }}
        />
      ))}
      <AddItem todo={todo} compact={indent} first={first} />
      {undo.item && <UndoBar title={undo.item.item.title} undo={undo} />}
    </ul>
  )
}

/** How long a still finger on an item takes to open it for typing, ms: under the card's 400 ms lift. */
const ITEM_HOLD_MS = 300

/**
 * One item of a group: a tap on its box ticks it, a tap on its words (since
 * 2026-11-26), a right-click, a hold on a touch screen, or F2 opens its name
 * for typing in place (owner, 2026-11-23: "allow
 * to edit to do items directly on view page (maybe a right click or tap and
 * hold on an item?)"). Return or leaving the box saves, Escape keeps the old
 * name, and rubbing it out takes the item away (Undo in the group).
 *
 * The hold fires before the card's own hold-to-drag (400 ms), lights the row
 * and calls the drag and the swipe off; a finger that moves first is still
 * the row's swipe or the page's scroll. The box opens on the RELEASE, not
 * when the hold fires: swapping the button out from under a finger that is
 * still down would leave its touchend nowhere to go, and iOS raises the
 * keyboard only for a focus inside a touch. That release ticks nothing.
 */
type ItemDrag = {
  attr: string
  className: string
  lifted: Drag | null
  lift: (x: number, y: number) => void
  grip?: (e: ReactPointerEvent) => void
  opener: (open: (() => void) | null) => void
  up?: () => void
  down?: () => void
}

function ItemRow({ todo, item, compact, onRemoved, drag }: { todo: Todo; item: TodoItem; compact: boolean; onRemoved: () => void; drag: ItemDrag }) {
  const t = useT()
  const setItemDone = useTodoStore((s) => s.setItemDone)
  const renameItem = useTodoStore((s) => s.renameItem)
  const [text, setText] = useState<string | null>(null)
  const [held, setHeld] = useState(false)
  const box = useRef<HTMLTextAreaElement | null>(null)
  const hold = useRef<{ x: number; y: number; timer?: ReturnType<typeof setTimeout>; fired: boolean } | null>(null)
  const done = useRef(false)
  const on = item.doneAt !== undefined
  const height = compact ? 'min-h-[32px]' : 'min-h-[40px]'

  const open = () => {
    done.current = false
    flushSync(() => setText(item.title))
    focusEnd()
  }
  const focusEnd = () => {
    const el = box.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }
  // The group's drag calls this for a hold let go without moving.
  const openRef = useRef(open)
  openRef.current = open
  const { opener } = drag
  useEffect(() => {
    opener(() => openRef.current())
    return () => opener(null)
  }, [opener])
  const finish = (save: boolean) => {
    if (done.current || text === null) return
    done.current = true
    const name = text.trim()
    setText(null)
    if (!save) return
    void renameItem(todo.id, item.id, text)
    if (!name) onRemoved()
  }

  if (text !== null) {
    return (
      <li onTouchStart={(e) => e.stopPropagation()}>
        <div className={`flex ${height} items-start gap-3 px-2 py-1`}>
          <span className="mt-1.5">
            <Tick on={on} />
          </span>
          <GrowingTextarea
            textareaRef={box}
            rows={1}
            className={`${inputCls} resize-none py-1.5 leading-snug`}
            value={text}
            aria-label={t('todo.group_item_name')}
            enterKeyHint="done"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                finish(false)
                return
              }
              // Return saves; an item is one line.
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
              e.preventDefault()
              finish(true)
            }}
            onBlur={() => finish(true)}
          />
        </div>
      </li>
    )
  }

  const cancelHold = () => {
    if (hold.current?.timer) clearTimeout(hold.current.timer)
    hold.current = null
    setHeld(false)
  }
  const lifted = drag.lifted
  return (
    <li
      {...{ [`data-${drag.attr}`]: item.id }}
      className={`relative ${drag.className}`}
      style={lifted ? { transform: `translate(${lifted.dx}px, ${lifted.dy}px)`, zIndex: 40 } : undefined}
      onTouchStart={(e) => {
        if (e.touches.length !== 1) return cancelHold()
        const p = e.touches[0]
        const h: NonNullable<typeof hold.current> = { x: p.clientX, y: p.clientY, fired: false }
        h.timer = setTimeout(() => {
          h.fired = true
          navigator.vibrate?.(12)
          // The card's lift and the row's swipe were waiting on this finger
          // too: they listen for a cancel on the document (useTodoDrag).
          document.dispatchEvent(new Event('touchcancel'))
          // The finger is the item's drag now (2026-12-21): moving takes it
          // to a new place, letting go unmoved opens it for typing (the
          // drag's hold). The drag owns the rest of this touch.
          hold.current = null
          drag.lift(h.x, h.y)
        }, ITEM_HOLD_MS)
        hold.current = h
      }}
      onTouchMove={(e) => {
        const h = hold.current
        if (!h) return
        // Held: the finger is the box's now, not the swipe's.
        if (h.fired) return e.stopPropagation()
        const p = e.touches[0]
        if (Math.hypot(p.clientX - h.x, p.clientY - h.y) > 8) cancelHold()
      }}
      onTouchEnd={(e) => {
        const fired = hold.current?.fired
        cancelHold()
        if (!fired) return
        // No click from this release (no tick), and the box opens and
        // takes the keyboard inside the touch, as iOS requires.
        e.preventDefault()
        e.stopPropagation()
        open()
      }}
      onTouchCancel={cancelHold}
    >
      {/* The box ticks it; the words open it for typing (James, 2026-11-26:
          a click on the text must not tick it). A right-click, a hold or F2
          does the same from either. */}
      <div
        onContextMenu={(e) => {
          // Only on an item: the browser's own menu everywhere else.
          e.preventDefault()
          if (!hold.current?.fired) open()
        }}
        onKeyDown={(e) => {
          if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            const move = e.key === 'ArrowUp' ? drag.up : drag.down
            if (!move) return
            e.preventDefault()
            // The same item's words keep the focus in its new place, in this
            // list (the to-do's page sits over the list, which has it too).
            const list = e.currentTarget.closest('ul')
            move()
            requestAnimationFrame(() => (list?.querySelector(`li[data-${drag.attr}="${item.id}"] button + button`) as HTMLElement | null)?.focus())
            return
          }
          if (e.key !== 'F2') return
          e.preventDefault()
          open()
        }}
        className={`group/item flex ${height} w-full select-none items-center rounded-lg transition-colors [-webkit-touch-callout:none] hover:bg-slate-800 ${held || lifted ? 'bg-slate-800 ring-1 ring-orange-400' : ''}`}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-label={on ? t('todo.mark_undone', { title: item.title }) : t('todo.mark_done', { title: item.title })}
          aria-keyshortcuts="F2"
          onClick={() => void setItemDone(todo.id, item.id, !on)}
          className={`flex ${height} shrink-0 items-center rounded-lg pl-2 pr-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
        >
          <Tick on={on} />
        </button>
        <button
          type="button"
          onClick={open}
          aria-label={t('todo.title_in_place', { title: item.title })}
          className={`flex ${height} min-w-0 flex-1 cursor-text items-center rounded-lg pl-1.5 pr-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
        >
          <span className={`min-w-0 break-words ${on ? 'text-slate-500 line-through decoration-slate-500' : 'text-slate-200'}`}>{item.title}</span>
        </button>
        {/* Photos on this line: the camera and a count, only once it has
            some. No camera to add one here (James, 2026-12-18: the add-photo
            shortcut on a sub-task in the list is gone). */}
        <PhotoMark owner={photoOwner('item', todo.id, item.id)} name={item.title} />
        {/* The website's grip (mouse), shown on hover; a touch screen holds
            the item instead, and the keyboard has Alt+↑ / Alt+↓. */}
        {drag.grip && (
          <span
            aria-hidden
            onPointerDown={drag.grip}
            className={`hidden ${height} w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-500 opacity-0 transition-opacity hover:bg-slate-700 hover:text-slate-200 group-hover/item:opacity-100 sm:flex`}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
              <circle cx="5.5" cy="4" r="1.2" /><circle cx="10.5" cy="4" r="1.2" />
              <circle cx="5.5" cy="8" r="1.2" /><circle cx="10.5" cy="8" r="1.2" />
              <circle cx="5.5" cy="12" r="1.2" /><circle cx="10.5" cy="12" r="1.2" />
            </svg>
          </span>
        )}
      </div>
    </li>
  )
}

/**
 * A + at the foot of a group's items (owner, 2026-11-22: "a way of
 * adding a grouped tick item directly from this view"). A tap turns it into a
 * box: Return adds and stays open for the next, Escape closes, and leaving it
 * adds what was typed, as the form's box does. Touches stop here, so holding
 * in the box selects text rather than lifting the card or swiping it.
 */
function AddItem({ todo, compact = false, first }: { todo: Todo; compact?: boolean; first?: () => void }) {
  const t = useT()
  const addItem = useTodoStore((s) => s.addItem)
  // first: an ordinary to-do's + opened this for its first item. It starts
  // open and focused (the + is flushed inside the tap, so iOS raises the
  // keyboard), and closing it with nothing added hands the card back. It stays
  // set until the box closes: Two lanes moves the card across at its first
  // item, and the box drawn there has to open again.
  const [open, setOpen] = useState(Boolean(first))
  const [text, setText] = useState('')
  const box = useRef<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    if (first) box.current?.focus()
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const add = () => {
    if (text.trim()) void addItem(todo.id, text)
    setText('')
  }
  const close = () => {
    setOpen(false)
    first?.()
  }
  const start = () => {
    // Mounted and focused inside the tap, so iOS raises the keyboard.
    flushSync(() => setOpen(true))
    box.current?.focus()
  }
  return (
    <li onTouchStart={(e) => e.stopPropagation()}>
      {open ? (
        <div className={`flex ${compact ? 'min-h-[32px]' : 'min-h-[40px]'} items-start gap-3 px-2 py-1`}>
          <span aria-hidden className="mt-2.5 flex h-5 w-5 shrink-0 items-center justify-center text-slate-500 [&>svg]:h-4 [&>svg]:w-4">
            <PlusIcon />
          </span>
          <GrowingTextarea
            textareaRef={box}
            rows={1}
            className={`${inputCls} resize-none py-1.5 leading-snug`}
            value={text}
            placeholder={t('todo.group_add')}
            aria-label={t('todo.group_add')}
            enterKeyHint="enter"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                setText('')
                close()
                return
              }
              // Return adds and stays in the box; an item is one line.
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
              e.preventDefault()
              add()
            }}
            onBlur={() => {
              add()
              close()
            }}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={start}
          aria-label={t('todo.group_add')}
          className={`group/add flex ${compact ? 'min-h-[32px]' : 'min-h-[40px]'} w-full items-center gap-3 rounded-lg px-2 text-left text-sm text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
        >
          <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center [&>svg]:h-4 [&>svg]:w-4">
            <PlusIcon />
          </span>
          {/* The + alone; the words only on hover or focus (owner, 2026-11-22:
              "Only show 'add an item' on hover, + is enough"). */}
          <span aria-hidden className="opacity-0 transition-opacity group-hover/add:opacity-100 group-focus-visible/add:opacity-100">
            {t('todo.group_add')}
          </span>
        </button>
      )}
    </li>
  )
}

/** The tick box's square, for a to-do and for an item of a group. */
/** How far right, as a share of the row's width, a finger goes to strike a to-do through. */
const STRIKE_AT = 0.55

/**
 * The phone app's strike-through swipe (James, 2026-11-26: "swiping along a
 * to-do draws the strike-through across the text as the finger moves; let go
 * past the end and it completes, stop midway and the strike springs back and
 * nothing changes"). Swipe RIGHT strikes and ticks off; swipe LEFT is still
 * the row's Delete with Undo (SwipeRow) — the suite's two-way swipe, with
 * striking as the second action. A light buzz as the line reaches the end,
 * so the thumb knows letting go will tick it. Touch only, and only a
 * sideways drag: a vertical one stays the page's scroll, and a hold stays the
 * lift to drag.
 */
export function useStrike(onStrike: (() => void) | undefined) {
  const [p, setP] = useState(0)
  const [live, setLive] = useState(false)
  const g = useRef<{ x: number; y: number; w: number; axis: 'none' | 'x' | 'y'; past: boolean } | null>(null)
  const start = (e: ReactTouchEvent) => {
    if (!onStrike || e.touches.length !== 1) return
    const t0 = e.touches[0]
    g.current = { x: t0.clientX, y: t0.clientY, w: e.currentTarget.getBoundingClientRect().width || 1, axis: 'none', past: false }
  }
  const move = (e: ReactTouchEvent) => {
    const s = g.current
    const t0 = e.touches[0]
    if (!s || !t0) return
    const dx = t0.clientX - s.x
    const dy = t0.clientY - s.y
    if (s.axis === 'none') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      s.axis = dx > 0 && Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (s.axis === 'x') setLive(true)
    }
    if (s.axis !== 'x') return
    const next = Math.max(0, Math.min(1, dx / (s.w * STRIKE_AT)))
    if ((next >= 1) !== s.past) {
      s.past = next >= 1
      if (s.past) navigator.vibrate?.(10)
    }
    setP(next)
  }
  const end = () => {
    const s = g.current
    g.current = null
    if (!s || s.axis !== 'x') return
    setLive(false)
    if (s.past && onStrike) {
      onStrike()
      setP(0)
      return
    }
    setP(0)
  }
  const cancel = () => {
    g.current = null
    setLive(false)
    setP(0)
  }
  // The line under the finger: drawn as a background on the inline name, so
  // it runs along every line of a long one; it follows the finger while
  // live, and springs back once let go.
  const style: CSSProperties | undefined = onStrike
    ? {
        backgroundImage: 'linear-gradient(currentColor, currentColor)',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: '0 55%',
        backgroundSize: `${p * 100}% 2px`,
        WebkitBoxDecorationBreak: 'clone',
        boxDecorationBreak: 'clone',
        transition: live ? 'none' : 'background-size 200ms ease-out',
      }
    : undefined
  return { start, move, end, cancel, style }
}

export function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
        on ? 'border-orange-500 bg-orange-500 text-slate-950' : 'border-slate-500 bg-slate-950 hover:border-orange-400'
      }`}
    >
      {on && (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.25">
          <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  )
}

/**
 * A group's items in the form (2026-10-30). No "Make it a group" button any
 * more (James, 2026-11-19: "show the first nested tick box and if they type it
 * in then it's a group and it shows the next tick box ready"): there is always
 * one empty tick box at the foot, and typing in it makes it an item with a
 * fresh empty box under it. No items, an ordinary to-do. Return goes to the
 * next box; Backspace in an emptied one takes it out.
 */
function GroupEditor({ items, onChange }: { items: TodoItem[]; onChange: (items: TodoItem[]) => void }) {
  const t = useT()
  // The empty box's id. Typing turns it into the item with this id, so React
  // keeps the same input — and the caret in it — and draws a new empty one.
  const [nextId, setNextId] = useState(newId)
  const listRef = useRef<HTMLUListElement>(null)
  const inputAt = (i: number) => listRef.current?.querySelectorAll('input')[i]
  // After a row is taken out, the next frame's list.
  const focusAt = (i: number) => requestAnimationFrame(() => inputAt(i)?.focus())
  const drop = (id: string) => onChange(items.filter((x) => x.id !== id))
  const rows: TodoItem[] = [...items, { id: nextId, title: '' }]
  return (
    <div>
      {items.length > 0 && <span className={label}>{t('todo.group_items')}</span>}
      <ul ref={listRef} className="space-y-1">
        {rows.map((item, i) => {
          const blank = item.id === nextId
          return (
            <li key={item.id} className="flex items-center gap-2.5 pl-1">
              <Tick on={item.doneAt !== undefined} />
              <span className={fieldWrap}>
                <input
                  className={fieldInput}
                  value={item.title}
                  placeholder={blank ? t('todo.group_add') : undefined}
                  aria-label={blank ? t('todo.group_add') : t('todo.group_item_name')}
                  enterKeyHint="next"
                  onChange={(e) => {
                    const title = e.target.value
                    if (!blank) return onChange(items.map((x) => (x.id === item.id ? { ...x, title } : x)))
                    if (!title.trim()) return
                    onChange([...items, { id: nextId, title }])
                    setNextId(newId())
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Enter') {
                      // The next box, never the form's Save. It is already
                      // there, so at once: what is typed next goes in it.
                      e.preventDefault()
                      inputAt(i + 1)?.focus()
                    } else if (e.key === 'Backspace' && !blank && item.title === '') {
                      e.preventDefault()
                      drop(item.id)
                      focusAt(Math.max(0, i - 1))
                    }
                  }}
                  onBlur={() => {
                    if (!blank && !item.title.trim()) drop(item.id)
                  }}
                />
              </span>
              {blank ? (
                <span className="h-10 w-10 shrink-0" aria-hidden />
              ) : (
                <button
                  type="button"
                  className="h-10 w-10 shrink-0 rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  aria-label={t('todo.group_remove', { title: item.title })}
                  onClick={() => drop(item.id)}
                >
                  <svg viewBox="0 0 16 16" className="mx-auto h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                    <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The quick snoozes as buttons, each with the day it lands on. */
/**
 * The urgent / important matrix as a grid to tap (James, 2026-12-09: "a grid
 * choice with urgent and important on the axis so you don't think about do
 * now etc"): Urgent / Not urgent across the top, Important / Not important
 * down the side, and four plain boxes between them. The box names (Do first
 * and so on) stay on the matrix itself, not here. The chosen box takes its
 * colour and a tick. `value` absent (a selection of mixed ones) ticks none.
 */
function QuadrantPicker({
  value,
  onPick,
  ongoing,
  onOngoing,
}: {
  value?: Quadrant
  onPick: (q: Quadrant) => void
  /** Keep ongoing (James, 2026-12-10: in the matrix section and the Priority popup). Absent: no toggle. */
  ongoing?: boolean
  onOngoing?: (on: boolean) => void
}) {
  const t = useT()
  const mx = useMatrixLabels()
  const axis = 'text-xs font-semibold text-slate-400'
  const cell = (q: Quadrant) => {
    const on = value === q
    return (
      <button
        key={q}
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={mx.note(q)}
        onClick={() => onPick(q)}
        className={`flex h-16 items-center justify-center rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${on ? `${QUADRANT_LOOK[q].box} ring-1 ring-orange-400/60` : 'border-slate-800 hover:border-slate-600 hover:bg-slate-800/40'}`}
      >
        {on && (
          <svg viewBox="0 0 24 24" className={`h-6 w-6 ${QUADRANT_LOOK[q].text}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5 10 17.5 19 7" />
          </svg>
        )}
      </button>
    )
  }
  return (
    <div role="radiogroup" aria-label={t('todo.priority')} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
      <span />
      <span className={`${axis} text-center`} aria-hidden>
        {mx.urgent}
      </span>
      <span className={`${axis} text-center`} aria-hidden>
        {mx.notUrgent}
      </span>
      <span className={`${axis} pr-1 text-right`} aria-hidden>
        {mx.important}
      </span>
      {cell('do')}
      {cell('plan')}
      <span className={`${axis} pr-1 text-right`} aria-hidden>
        {mx.notImportant}
      </span>
      {cell('delegate')}
      {cell('later')}
      {onOngoing && (
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(ongoing)}
          onClick={() => onOngoing(!ongoing)}
          className={`col-span-2 col-start-2 mt-1 flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${ongoing ? `${ONGOING_LOOK.box} ring-1 ring-orange-400/60` : 'border-slate-800 hover:border-slate-600 hover:bg-slate-800/40'}`}
        >
          <span aria-hidden className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${ongoing ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-600'}`}>
            {ongoing && (
              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5 10 17.5 19 7" />
              </svg>
            )}
          </span>
          <span className="text-sm text-slate-200">
            <span aria-hidden>{ONGOING_LOOK.emoji} </span>
            {t('todo.ongoing_keep')}
            <span className="block text-xs text-slate-500">{t('todo.ongoing_note')}</span>
          </span>
        </button>
      )}
    </div>
  )
}

/** 🎯 Priority for one to-do or several: a tap on a box moves them there and closes. */
function QuadrantSheet({
  count,
  value,
  onPick,
  onClose,
  ongoing,
  onOngoing,
}: {
  count: number
  value?: Quadrant
  onPick: (q: Quadrant) => void
  onClose: () => void
  ongoing?: boolean
  onOngoing?: (on: boolean) => void
}) {
  const t = useT()
  return (
    <Modal title={count === 1 ? t('todo.priority') : t.plural('todo.priority_many', count)} onClose={onClose} phone="sheet">
      <QuadrantPicker value={value} onPick={onPick} ongoing={ongoing} onOngoing={onOngoing} />
    </Modal>
  )
}

function SnoozeButtons({ today, value, onPick }: { today: ReturnType<typeof todayParts>; value?: string; onPick: (until: string) => void }) {
  const t = useT()
  return (
    <div className="u-chips" data-u-density="regular">
      {snoozeChoices(today).map((c) => (
        <PickChip key={c.key} selected={value === c.until} onClick={() => onPick(c.until)}>
          {t(`todo.snooze_${c.key}` as const)}
          <span className="opacity-70">{shortDate(c.until, today)}</span>
        </PickChip>
      ))}
    </div>
  )
}

/**
 * Snooze one or several to-dos (James, 2026-11-19): tomorrow, next week, next
 * month, or a day of your own. Gone from the list until that day.
 */
function SnoozeSheet({
  count,
  today,
  current,
  onPick,
  onClose,
}: {
  count: number
  today: ReturnType<typeof todayParts>
  current?: string
  onPick: (until: string | undefined) => void
  onClose: () => void
}) {
  const t = useT()
  // The date picker's day waits for Snooze: the phone's wheel changes it as it spins.
  const [day, setDay] = useState(current ?? '')
  const min = addDays(today, 1)
  const dayId = useId()
  return (
    <Modal title={count === 1 ? t('todo.snooze_until') : t.plural('todo.snooze_many', count)} onClose={onClose} phone="sheet">
      <div className="space-y-4">
        <SnoozeButtons today={today} value={current} onPick={onPick} />
        <div>
          <label htmlFor={dayId} className={label}>
            {t('todo.snooze_pick')}
          </label>
          <div className="flex items-center gap-2">
            <DateField id={dayId} min={min} value={day} onChange={setDay} className="flex-1" />
            <button type="button" className={btnPrimary} disabled={!day || day < min} onClick={() => onPick(day)}>
              {t('todo.snooze')}
            </button>
          </div>
        </div>
        {current && current >= min && (
          <button type="button" className={btnSubtle} onClick={() => onPick(undefined)}>
            {t('todo.wake')}
          </button>
        )}
      </div>
    </Modal>
  )
}

/**
 * A to-do, full screen (James, 2026-11-30: "When opening a to-do item, show it
 * full screen and add the quick action buttons"), the way a note and a person
 * open. A tap on a to-do opens this; Fine-tune opens the form over it. What it
 * holds: its deadline, snooze and daily marks, its tags, photos, its details
 * (tap to type, saved as you go) and a group's items. The quick actions are
 * the usual row — ✅ Done and 💤 Snooze to start, a "+" to keep another, "…"
 * for the rest once — at the bottom of the phone's screen, across the top on
 * the website.
 */
function TodoPage({ id, onDone }: { id: string; onDone: (todo: Todo) => void }) {
  const t = useT()
  const mx = useMatrixLabels()
  const kit = usePhoneKit()
  const todo = useTodoStore((s) => s.todos.find((x) => x.id === id))
  const view = useTodoStore((s) => s.view)
  const edit = useTodoStore((s) => s.edit)
  const patch = useTodoStore((s) => s.patch)
  const setDone = useTodoStore((s) => s.setDone)
  const setPinned = useTodoStore((s) => s.setPinned)
  const snooze = useTodoStore((s) => s.snooze)
  const setQuadrant = useTodoStore((s) => s.setQuadrant)
  const setOngoing = useTodoStore((s) => s.setOngoing)
  const allTags = useBookStore((s) => s.tags)
  const order = useSettingsStore((s) => s.todoActions)
  const setSettings = useSettingsStore((s) => s.set)
  const say = useNativeNav((s) => s.say)
  const addPhotos = useAddPhotos(photoOwner('todo', id))
  const kind = useKindOf(todo)
  const today = useMemo(() => todayParts(), [])
  const [sheet, setSheet] = useState<'tags' | 'colour' | 'snooze' | 'due' | 'priority' | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  // ☑️ Sub-tasks (James, 2026-12-17: "add a quick action for add sub tasks"):
  // the add line opens, focused, under the details; a plain to-do becomes a
  // group with its first one. Counts up so a second tap opens it again.
  const [addingItems, setAddingItems] = useState(0)
  const { text, flush } = useSavedText({ stored: todo?.details ?? '', save: (details) => void patch(id, { details }) })
  const formatButton = useFormatButton(text)
  // Deleted (here, from Fine-tune or by another device's sync): nothing to show.
  useEffect(() => {
    if (!todo) view(null)
  }, [todo, view])
  if (!todo) return null

  const title = todo.title || t('c.untitled')
  const done = todo.doneAt !== undefined
  const chips = todo.tagIds.map((x) => allTags.find((y) => y.id === x)).filter((x): x is Tag => Boolean(x) && !isList(x!))
  const days = todo.due ? daysUntil(todo.due, today) : null
  const progress = groupProgress(todo)
  const quadrant = quadrantOf(todo)
  const close = () => view(null)
  const tell = (message: string) => {
    if (kit) return say(message)
    setStatus(message)
    setTimeout(() => setStatus(null), 2000)
  }
  const asText = () => [todo.title, ...fieldLines(todo, kind), plainFormat(todo.details), ...(todo.items ?? []).map((i) => `${i.doneAt ? '☑' : '☐'} ${i.title}`)].filter((v) => v.trim()).join('\n')
  const buttons: Record<TodoAction, QuickButton> = {
    done: {
      emoji: '\u{2705}',
      label: done ? t('todo.not_done') : t('todo.mark_done_short'),
      pressed: done,
      onClick: () => {
        if (done) return void setDone(todo.id, false)
        // Back to the list, where it shows struck through with Undo.
        close()
        onDone(todo)
      },
    },
    snooze: { emoji: '\u{1F4A4}', label: t('todo.snooze'), pressed: isSnoozed(todo, today), onClick: () => setSheet('snooze') },
    due: { emoji: '\u{23F0}', label: t('todo.deadline'), pressed: Boolean(todo.due), onClick: () => setSheet('due') },
    priority: { emoji: '\u{1F3AF}', label: t('todo.priority'), pressed: quadrant !== 'later', onClick: () => setSheet('priority') },
    items: {
      emoji: '\u{2611}\u{FE0F}',
      label: t('todo.add_subtasks'),
      // Mounted and focused inside the tap, so iOS raises the keyboard.
      onClick: () => flushSync(() => setAddingItems((n) => n + 1)),
    },
    pin: { emoji: '\u{1F4CC}', label: todo.pinnedAt ? t('todo.unpin') : t('todo.pin'), pressed: Boolean(todo.pinnedAt), onClick: () => void setPinned(todo.id, !todo.pinnedAt) },
    photo: { emoji: '\u{1F4F7}', label: t('photo.add'), onClick: () => void addPhotos() },
    tags: { emoji: '\u{1F3F7}\u{FE0F}', label: t('field.tags'), onClick: () => setSheet('tags') },
    colour: { emoji: '\u{1F3A8}', label: t('tint.title'), onClick: () => setSheet('colour') },
    copy: { emoji: '\u{1F4CB}', label: t('notes.copy'), onClick: () => void copyText(asText()).then((ok) => tell(ok ? t('notes.copied') : t('export.copy_failed'))) },
    share: {
      emoji: '\u{1F4E4}',
      label: t('action_share'),
      onClick: () =>
        void shareText(title, asText()).then((r) => {
          if (r === 'copied') tell(t('notes.copied'))
          else if (r === 'failed') tell(t('export.copy_failed'))
        }),
    },
    format: formatButton,
  }

  return (
    <FullPage
      title={title}
      editTitle={{ value: todo.title, label: t('form.name'), placeholder: t('todo.placeholder'), onSave: (name) => void patch(todo.id, { title: name }) }}
      backLabel={t('tab_todos')}
      onClose={close}
      onFineTune={() => edit(todo.id)}
      actions={
        kit && text.formatting ? <FormatBar text={text} footer /> :
        <QuickActions buttons={buttons} all={TODO_ACTIONS} order={order} onChange={(todoActions) => setSettings({ todoActions })} label={t('actions_label')} status={status} footer={Boolean(kit)} />
      }
      layers={
        <>
          {sheet === 'snooze' && (
            <SnoozeSheet
              count={1}
              today={today}
              current={todo.snoozedUntil}
              onPick={(until) => {
                void snooze([todo.id], until)
                setSheet(null)
              }}
              onClose={() => setSheet(null)}
            />
          )}
          {sheet === 'priority' && (
            <QuadrantSheet
              count={1}
              value={isSorted(todo) ? quadrant : undefined}
              onPick={(q) => {
                void setQuadrant([todo.id], q)
                setSheet(null)
              }}
              ongoing={Boolean(todo.ongoing)}
              onOngoing={(on) => void setOngoing([todo.id], on)}
              onClose={() => setSheet(null)}
            />
          )}
          {sheet === 'due' && <DueSheet value={todo.due} onPick={(due) => void patch(todo.id, { due })} onClose={() => setSheet(null)} />}
          {sheet === 'tags' && <TagSheet value={todo.tagIds} onChange={(tagIds) => void patch(todo.id, { tagIds })} onClose={() => setSheet(null)} backLabel={title} />}
          {sheet === 'colour' && <TintSheet value={todo.tint} tags={chips} onChange={(tint) => void patch(todo.id, { tint })} onClose={() => setSheet(null)} />}
        </>
      }
    >
      {(todo.due || isSnoozed(todo, today) || todo.daily || done || todo.pinnedAt || quadrant !== 'later') && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {done && <span className="font-medium text-emerald-300">{t('todo.mark_done_short')}</span>}
          {quadrant !== 'later' && (
            <button type="button" className={`font-medium ${QUADRANT_LOOK[quadrant].text}`} onClick={() => setSheet('priority')}>
              <span aria-hidden>{QUADRANT_LOOK[quadrant].emoji} </span>
              {mx.box(quadrant)}
            </button>
          )}
          {todo.pinnedAt && !done && (
            <span className="text-slate-400">
              <PinMark />
              {t('todo.pinned')}
            </span>
          )}
          {todo.due && (
            <span className={`font-medium tabular-nums ${days! < 0 ? 'text-rose-300' : days! <= 1 ? 'text-orange-300' : 'text-slate-400'}`}>
              <span aria-hidden>⏰ </span>
              {dueLabel(todo.due, today)}
            </span>
          )}
          {isSnoozed(todo, today) && (
            <span className="tabular-nums text-sky-300">
              <span aria-hidden>💤 </span>
              {t('todo.snoozed_until', { date: shortDate(todo.snoozedUntil!, today) })}
            </span>
          )}
          {todo.daily && (
            <span className="text-slate-400">
              <span aria-hidden>🔁 </span>
              {t('todo.daily')}
            </span>
          )}
        </div>
      )}
      {chips.length > 0 && (
        <div className="u-chips" data-u-density="regular">
          {chips.map((c) => (
            <TagChip key={c.id} name={c.name} colour={c.colour} pattern={c.pattern} />
          ))}
        </div>
      )}
      {kind && <FieldValues note={todo} template={kind} />}
      {/* Photos, on this device only; 📷 in the quick actions adds one. */}
      <PhotoStrip owner={photoOwner('todo', todo.id)} name={title} addable={false} />
      <div>
        <span className={label}>{t('todo.details')}</span>
        <TextInPlaceBox text={text} name={t('todo.details')} onLeave={flush} />
      </div>
      {(todo.items !== undefined || addingItems > 0) && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 pt-2">
          {progress && progress.count > 0 && (
            <p className="mb-1 px-3 text-xs font-medium tabular-nums text-slate-500">{t('todo.group_count', { done: progress.done, count: progress.count })}</p>
          )}
          <GroupItems
            key={addingItems}
            todo={todo.items ? todo : { ...todo, items: [] }}
            first={addingItems ? () => setAddingItems(0) : undefined}
          />
        </div>
      )}
    </FullPage>
  )
}

/** ⏰ Deadline from a to-do's page: a day, or none. */
function DueSheet({ value, onPick, onClose }: { value?: string; onPick: (due: string | undefined) => void; onClose: () => void }) {
  const t = useT()
  const [day, setDay] = useState(value ?? '')
  const dayId = useId()
  return (
    <Modal title={t('todo.deadline')} onClose={onClose} phone="sheet">
      <div className="space-y-4">
        <div>
          <label htmlFor={dayId} className={label}>
            {t('todo.deadline')}
          </label>
          <DateField id={dayId} value={day} onChange={setDay} className="w-full" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {value ? (
            <button
              type="button"
              className={btnSubtle}
              onClick={() => {
                onPick(undefined)
                onClose()
              }}
            >
              {t('c.clear')}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className={btnPrimary}
            disabled={!day || day === value}
            onClick={() => {
              onPick(day)
              onClose()
            }}
          >
            {t('c.save')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/**
 * Add or edit one to-do. A new one asks for its name, its text and whether it
 * is a group; Fine-tune adds the deadline and the tags (James, 2026-10-30).
 * Delete lives here for an existing one.
 */
function TodoForm({ id }: { id: string }) {
  const t = useT()
  const existing = useTodoStore((s) => (id === 'new' ? undefined : s.todos.find((t) => t.id === id)))
  const save = useTodoStore((s) => s.save)
  const remove = useTodoStore((s) => s.remove)
  const close = useTodoStore((s) => s.edit)
  const kinds = useTodoKinds()
  const shownKind = useTodoStore((s) => s.kindFilter)
  const startKind = existing ? existing.templateId : kinds.some((x) => x.id === shownKind) ? shownKind : undefined
  const [start] = useState<TodoDraft>(() => ({
    id: existing?.id,
    title: existing?.title ?? useTodoStore.getState().prefillTitle ?? '',
    details: existing?.details ?? '',
    due: existing?.due,
    tagIds: existing?.tagIds ?? [],
    ...(existing?.items?.length ? { items: existing.items } : {}),
    ...(existing?.snoozedUntil ? { snoozedUntil: existing.snoozedUntil } : {}),
    ...(existing?.daily ? { daily: true } : {}),
    ...(existing?.ongoing ? { ongoing: true } : {}),
    ...(existing?.urgent ? { urgent: true } : {}),
    ...(existing?.important ? { important: true } : {}),
    ...(existing?.sorted ? { sorted: true } : {}),
    ...(existing?.fields ? { fields: existing.fields } : {}),
    // A new one is of the kind on show (View ▸ To buy).
    ...(startKind ? { templateId: startKind } : {}),
  }))
  const [draft, setDraft] = useState<TodoDraft>(start)
  const draftRef = useRef(draft)
  draftRef.current = draft
  const changed = Boolean(existing) && draftChanged(start, draft)
  // Once per open form, like the tab's own.
  const today = useMemo(() => todayParts(), [])
  const snoozeId = useId()
  const [confirming, setConfirming] = useState(false)
  // A new one opens on its name, details and tick boxes; More shows the
  // deadline, the snooze and the tags (James, 2026-11-19: "I want to add a
  // snooze until date during creation … it would be under more"). Fine-tune
  // shows them from the start.
  const [more, setMore] = useState(Boolean(existing))
  const titleId = useId()
  const detailsId = useId()
  const dueId = useId()
  const patch = (p: Partial<TodoDraft>) => setDraft((d) => ({ ...d, ...p }))
  const valid = draft.title.trim() !== ''
  const kind = kinds.find((x) => x.id === draft.templateId)

  // Fine-tune saves as it closes, however it closes: a click off it, Escape,
  // the ✕, Close or the phone's back (owner, 2026-11-22: "Autosave the entry
  // if you click off the popup, no need for a save button just a close and
  // then discard changes when edited"). A new to-do still has Add and Cancel.
  const leave = () => {
    if (!existing) return close(null)
    // A box that still has focus (the group's add box) hands over what is
    // typed in it first; the flush puts that in the draft before it is read.
    flushSync(() => (document.activeElement as HTMLElement | null)?.blur?.())
    const next = draftOnClose(start, draftRef.current)
    if (next) void save(next)
    else close(null)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (existing) leave()
    else if (valid) void save(draft)
  }

  return (
    <Modal title={existing ? t('todo.fine_tune') : t('add_todo')} onClose={leave}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor={titleId} className={label}>
            {t('form.name')}
          </label>
          <span className={fieldWrap}>
            <input
              id={titleId}
              className={fieldInput}
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder={t('todo.placeholder')}
              autoFocus={autoFocusOK()}
              required
            />
          </span>
        </div>
        {kinds.length > 0 && (
          <div role="group" aria-label={t('todo.kind')}>
            <span className={label}>{t('todo.kind')}</span>
            <div className="u-chips" data-u-density="regular">
              <PickChip type="button" selected={!kind} onClick={() => setDraft((d) => draftToKind(d, kind, null))}>
                {t('todo.kind_plain')}
              </PickChip>
              {kinds.map((x) => (
                <PickChip key={x.id} type="button" selected={kind?.id === x.id} onClick={() => setDraft((d) => draftToKind(d, kind, x))}>
                  {x.name}
                </PickChip>
              ))}
            </div>
          </div>
        )}
        {kind?.fields.map((f) => (
          <FieldInput key={f.id} field={f} value={draft.fields?.[f.id] ?? ''} onChange={(v) => setDraft((d) => ({ ...d, fields: { ...d.fields, [f.id]: v } }))} />
        ))}
        <div>
          <label htmlFor={detailsId} className={label}>
            {t('todo.details')}
          </label>
          <GrowingTextarea
            id={detailsId}
            className={textareaCls}
            rows={3}
            value={draft.details}
            onChange={(e) => patch({ details: e.target.value })}
          />
        </div>
        <GroupEditor items={draft.items ?? []} onChange={(items) => patch({ items: items.length ? items : undefined })} />
        {/* Photos, on this device only: once it exists (a new one has no id yet). */}
        {existing && <PhotoStrip owner={photoOwner("todo", existing.id)} name={existing.title || t("c.untitled")} addable={false} />}
        {/* Renew daily (2026-11-20): unticked to start, as every switch is. */}
        <label className="flex items-start gap-2.5 text-sm text-slate-200">
          <input type="checkbox" className={`${checkboxCls} mt-0.5`} checked={Boolean(draft.daily)} onChange={(e) => patch({ daily: e.target.checked || undefined, ...(e.target.checked ? { ongoing: undefined } : {}) })} />
          <span>
            <span aria-hidden>🔁 </span>
            {t('todo.daily')}
            <span className="block text-xs text-slate-500">{t('todo.daily_note')}</span>
          </span>
        </label>
        {/* A new one is its name, its text and maybe a group (James,
            2026-10-30); the deadline, snooze and tags wait under More. */}
        {!more ? (
          <button type="button" className={btnGhost} aria-expanded={false} onClick={() => setMore(true)}>
            {t('form.more')}
          </button>
        ) : (
        <>
        <div>
          <label htmlFor={dueId} className={label}>
            {t('todo.deadline')}
          </label>
          <div className="flex items-center gap-2">
            {/* A calendar button opening the device's own picker (DateField). */}
            <DateField id={dueId} value={draft.due ?? ''} onChange={(v) => patch({ due: v || undefined })} className="flex-1" />
            {draft.due && (
              <button type="button" className={btnSubtle} onClick={() => patch({ due: undefined })}>
                {t('c.clear')}
              </button>
            )}
          </div>
        </div>
        <div>
          <label htmlFor={snoozeId} className={label}>
            {t('todo.snooze_until')}
          </label>
          <div className="space-y-2">
            <SnoozeButtons today={today} value={draft.snoozedUntil} onPick={(snoozedUntil) => patch({ snoozedUntil })} />
            <div className="flex items-center gap-2">
              <DateField
                id={snoozeId}
                min={addDays(today, 1)}
                value={draft.snoozedUntil ?? ''}
                onChange={(v) => patch({ snoozedUntil: v || undefined })}
                className="flex-1"
              />
              {draft.snoozedUntil && (
                <button type="button" className={btnSubtle} onClick={() => patch({ snoozedUntil: undefined })}>
                  {t('c.clear')}
                </button>
              )}
            </div>
          </div>
        </div>
        <div>
          <span className={label}>{t('todo.priority')}</span>
          <QuadrantPicker
            value={isSorted(draft) ? quadrantOf(draft) : undefined}
            onPick={(q) => patch({ urgent: undefined, important: undefined, ...quadrantMarks(q) })}
            ongoing={Boolean(draft.ongoing)}
            onOngoing={(on) => patch({ ongoing: on || undefined, ...(on ? { daily: undefined } : {}) })}
          />
        </div>
        <div>
          <span className={label}>{t('field.tags')}</span>
          <TagPicker forTodos value={draft.tagIds} onChange={(tagIds) => patch({ tagIds })} />
        </div>
        </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {existing ? (
            confirming ? (
              <button type="button" className={btnDanger} onClick={() => void remove(existing.id)}>
                {t('todo.really_delete')}
              </button>
            ) : (
              <button type="button" className={btnSubtle} onClick={() => setConfirming(true)}>
                {t('c.delete')}
              </button>
            )
          ) : (
            <span />
          )}
          {existing ? (
            <div className="flex gap-2">
              {/* Only once something is changed: closes leaving it as it was. */}
              {changed && (
                <button type="button" className={btnSubtle} onClick={() => close(null)}>
                  {t('form.discard_changes')}
                </button>
              )}
              <button type="button" className={btnGhost} onClick={leave} title={saveKeyLabel()}>
                {t('c.close')}
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" className={btnGhost} onClick={() => close(null)}>
                {t('c.cancel')}
              </button>
              <button type="submit" className={btnPrimary} disabled={!valid} title={saveKeyLabel()}>
                {t('todo.add')}
              </button>
            </div>
          )}
        </div>
      </form>
    </Modal>
  )
}
