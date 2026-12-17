// Which to-do groups are folded shut (2026-11-11), on this device only: how
// the list looks here, not something worth syncing. One Set in localStorage,
// and one copy of it in memory that every row and the tab's "Collapse all /
// Open all" button (owner, 2026-11-23: "have a collapse / open all button")
// read, so folding them all moves every row at once.
//
// A long press on a fold sets the default (James, 2026-11-30: "Allow a long
// tap on collapse / open then set that as the default"): the fold turns, and
// every fold of that kind starts that way from then on — the ones already
// turned by hand included, so the list shows the choice at once. Each kind
// keeps its own default (a to-do group's items, a tag's group on To-do, the
// Daily, Snoozed and Done drawers, People's hidden ones). Tune this app ▸
// Reset to defaults forgets them (settingsStore.reset).

import { useCallback, useSyncExternalStore } from 'react'

const FOLD_KEY = 'bb.todo.folded'
/** Groups opened by hand while their kind's default is shut. */
const OPEN_KEY = 'bb.todo.opened'
const DEFAULTS_KEY = 'bb.fold.defaults'
/** The Daily drawer, kept as it was left on this device (2026-11-20). */
export const DAILY_OPEN_KEY = 'blackbook:todo-daily-open'

/** The kinds of fold a long press can set a default for. */
export type FoldKind = 'group' | 'tag' | 'daily' | 'snoozed' | 'done' | 'hidden' | 'deadline' | 'matrix' | 'later' | 'ongoing' | 'routine' | 'routineIdle' | 'routineDone' | 'deadlineBox'

/** How each kind starts with no default set: only Daily is open. */
const BUILT_IN: Record<FoldKind, boolean> = { group: false, tag: false, daily: false, snoozed: true, done: true, hidden: true, deadline: true, matrix: false, later: true, ongoing: false, routine: false, routineIdle: true, routineDone: true, deadlineBox: false }

/**
 * Kinds with no default of their own to set: Routines (James, 2026-12-17:
 * "open a collapsible by default only if it has active todos in it. Remove the
 * tap and hold to set collapsible default here"). A long press saved before
 * then is ignored for them.
 */
const FIXED: ReadonlySet<FoldKind> = new Set(['routine', 'routineIdle', 'routineDone'])

/** Tag groups' fold ids start with this (TodoView's TAG_FOLD_PREFIX). */
export const TAG_FOLD_PREFIX = 'tag-group:'

/**
 * Order by ▸ Deadline's fold of the to-dos with no deadline (James, 2026-12-12:
 * "show only ones with deadline and a collapsible for no deadline"). Starts shut.
 */
export const NO_DEADLINE_FOLD = 'deadline-group:none'

/** Which kind a group's fold id is: a tag's group, the no-deadline fold, or a to-do group. */
/**
 * Order by ▸ Matrix's sections, each a fold. The last box (Later, the least
 * to see) starts shut (James, 2026-12-15: "automatically collapse the latest
 * section"); the rest start open.
 */
export const MATRIX_FOLD_PREFIX = 'matrix-box:'
export const matrixFoldId = (box: string) => MATRIX_FOLD_PREFIX + box

/** Order by ▸ Deadline's boxes (2026-12-15): Overdue, This week, This month, Later. Open to start. */
export const DEADLINE_FOLD_PREFIX = 'deadline-box:'
export const deadlineFoldId = (box: string) => DEADLINE_FOLD_PREFIX + box

/** The Ongoing block's fold (James, 2026-12-15). Starts open. */
export const ONGOING_FOLD = 'block-fold:ongoing'

/**
 * The Routines tab's folds (2026-12-15): each period's block (open to start),
 * and the ones done in it (shut to start: the tab is about what is left).
 */
export const ROUTINE_FOLD_PREFIX = 'routine-block:'
export const ROUTINE_DONE_PREFIX = 'routine-done:'

/**
 * A Routines block's fold (2026-12-17): open to start only while it has
 * routines still to do in it, shut when it is empty or all done. The id says
 * which, so a block opened or shut by hand goes back to its start the moment
 * it gains or runs out of routines to do.
 */
export const ROUTINE_IDLE_PREFIX = 'routine-idle:'
export const routineFoldId = (block: string, active: boolean) => (active ? ROUTINE_FOLD_PREFIX : ROUTINE_IDLE_PREFIX) + block

export const kindOf = (id: string): FoldKind =>
  id.startsWith(TAG_FOLD_PREFIX) ? 'tag'
  : id.startsWith(ROUTINE_DONE_PREFIX) ? 'routineDone'
  : id.startsWith(ROUTINE_FOLD_PREFIX) ? 'routine'
  : id.startsWith(ROUTINE_IDLE_PREFIX) ? 'routineIdle'
  : id === ONGOING_FOLD ? 'ongoing'
  : id === NO_DEADLINE_FOLD ? 'deadline'
  : id.startsWith(DEADLINE_FOLD_PREFIX) ? 'deadlineBox'
  : id === MATRIX_FOLD_PREFIX + 'later' ? 'later'
  : id.startsWith(MATRIX_FOLD_PREFIX) ? 'matrix'
  : 'group'

function readSet(key: string): ReadonlySet<string> {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

function readDefaults(): Partial<Record<FoldKind, boolean>> {
  try {
    const v = JSON.parse(localStorage.getItem(DEFAULTS_KEY) ?? '{}')
    if (!v || typeof v !== 'object') return {}
    const out: Partial<Record<FoldKind, boolean>> = {}
    for (const k of Object.keys(BUILT_IN) as FoldKind[]) if (typeof v[k] === 'boolean') out[k] = v[k]
    return out
  } catch {
    return {}
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode: folds for this visit only */
  }
}

/** What every row reads: whether a group's fold is shut, defaults applied. */
export interface Folds {
  has: (id: string) => boolean
}

interface State {
  folded: ReadonlySet<string>
  opened: ReadonlySet<string>
  defaults: Partial<Record<FoldKind, boolean>>
  view: Folds
}

const startsShut = (kind: FoldKind, defaults: Partial<Record<FoldKind, boolean>>) =>
  FIXED.has(kind) ? BUILT_IN[kind] : (defaults[kind] ?? BUILT_IN[kind])

let state: State | null = null
const listeners = new Set<() => void>()

function make(folded: ReadonlySet<string>, opened: ReadonlySet<string>, defaults: Partial<Record<FoldKind, boolean>>): State {
  return {
    folded,
    opened,
    defaults,
    view: { has: (id) => folded.has(id) || (!opened.has(id) && startsShut(kindOf(id), defaults)) },
  }
}

const current = () => (state ??= make(readSet(FOLD_KEY), readSet(OPEN_KEY), readDefaults()))

function commit(next: State) {
  state = next
  write(FOLD_KEY, [...next.folded])
  write(OPEN_KEY, [...next.opened])
  write(DEFAULTS_KEY, next.defaults)
  for (const l of listeners) l()
}

/** `ids` folded shut (`on`) or opened, the rest left as they are. */
export function withFolds(set: ReadonlySet<string>, ids: readonly string[], on: boolean): ReadonlySet<string> {
  const next = new Set(set)
  for (const id of ids) {
    if (on) next.add(id)
    else next.delete(id)
  }
  return next
}

/**
 * What the button does for these groups: fold them all while any is open,
 * open them all once every one is folded. Null with no group to fold.
 */
export function foldAllAction(groupIds: readonly string[], set: Folds): 'collapse' | 'open' | null {
  if (groupIds.length === 0) return null
  return groupIds.some((id) => !set.has(id)) ? 'collapse' : 'open'
}

export function setFolds(ids: readonly string[], on: boolean) {
  const s = current()
  commit(make(withFolds(s.folded, ids, on), withFolds(s.opened, ids, !on), s.defaults))
}

/**
 * A long press: groups of these kinds start shut (`on`) or open from now on,
 * and every one of them already turned by hand follows.
 */
export function setFoldDefault(kinds: readonly FoldKind[], on: boolean) {
  const s = current()
  const keep = (id: string) => !kinds.includes(kindOf(id))
  const defaults = { ...s.defaults }
  for (const k of kinds) defaults[k] = on
  commit(make(new Set([...s.folded].filter(keep)), new Set([...s.opened].filter(keep)), defaults))
}

/** Whether a kind starts shut: the long press's default, else the built-in one. */
export function foldDefault(kind: FoldKind): boolean {
  return startsShut(kind, current().defaults)
}

/** Tune this app ▸ Reset to defaults: every fold kind back to how it starts. */
export function clearFoldDefaults() {
  const s = current()
  commit(make(s.folded, new Set(), {}))
  try {
    localStorage.removeItem(DAILY_OPEN_KEY)
  } catch {
    /* nothing kept to forget */
  }
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

const view = () => current().view

/** Every group's fold, defaults applied; re-renders when any fold changes. */
export function useFolds(): Folds {
  return useSyncExternalStore(subscribe, view, view)
}

/** One group: whether it is folded, and the way to fold or open it. */
export function useFolded(id: string): [boolean, (on: boolean) => void] {
  const set = useFolds()
  return [set.has(id), useCallback((on: boolean) => setFolds([id], on), [id])]
}

/** A drawer's (Daily, Snoozed, Done, People's hidden ones) starting state: open unless its default is shut. */
export function useFoldDefault(kind: FoldKind): boolean {
  const get = () => foldDefault(kind)
  return useSyncExternalStore(subscribe, get, get)
}
