// The buttons across the top of a note and of a contact (James, 2026-10-26:
// "allow the user to click and drag to customise their position, put it in a
// bin to hide … show a '+' in the empty slot and allow the user to pick one").
//
// 2026-10-27, the two rows matched: "use four buttons but only show the
// emojis. Instead of … have + and then allow them to choose the fourth one."
// Four places on both; three buttons to start, so the fourth is a "+". The
// choices are the same kind of thing on both (a reminder, a copy, a share), but
// each keeps its own order and its own pick: "don't sync the order and choice".

//
// 2026-11-18 (James): "have first two defined, the third as a '+' so user sees
// they can define it and the fourth as a … so they can quickly choose a
// different quick action one time", and the first two different for contacts
// and notes. So three places of the person's own — two buttons and a "+" to
// start — then a fixed "…" that runs any of the rest once without placing it
// (components/QuickActions). The "…" is not a slot: it is never stored, moved
// or binned.
// 2026-12-19 (James): "add an additional quick action button. So there's 5 at
// the bottom with a choice of 4 and then the more option. In people, have the
// default as the phone number, email, location, then the plus and then the
// ...". Four places of the person's own, then "…": three buttons and a "+" to
// start on every row.
export const QUICK_SLOTS = 4

// 'tags' (2026-11-05) is offered by a "+", never placed by default, so a row
// someone has already arranged is left exactly as it was.
// 'places' (2026-11-19) links the note to places on the Places tab; like
// 'tags', only ever offered by a "+" or the "…".
// 'photo' (the camera, moved here from the page: James, 2026-11-30) and
// 'colour' (a card's pastel, 2026-11-30) are offered by a "+" or the "…" on
// every row, never placed by default.
// 'format' (bold, bullets, tick boxes: James, 2026-12-30) is offered the same way.
export const NOTE_ACTIONS = ['format', 'contacts', 'tags', 'place', 'places', 'remind', 'copy', 'copyDelete', 'share', 'photo', 'colour'] as const
export type QuickAction = (typeof NOTE_ACTIONS)[number]
export const DEFAULT_QUICK_ACTIONS: readonly QuickAction[] = ['contacts', 'remind', 'place']

// 'family' (2026-12-28) puts the person in a family; offered by a "+" or the
// "…", never placed by default. 'photo' is their one photo.
export const CONTACT_ACTIONS = ['call', 'message', 'email', 'place', 'tags', 'share', 'remind', 'copy', 'pin', 'colour', 'family', 'photo', 'format'] as const
export type ContactAction = (typeof CONTACT_ACTIONS)[number]
export const DEFAULT_CONTACT_ACTIONS: readonly ContactAction[] = ['call', 'email', 'place']

// To-dos and places get the same row (James, 2026-11-30: "With all the quick
// actions it should be 2 pre-defined (changeable), One + for them to choose
// one and '...' for one-off picking of others"), on their full-screen pages.
// 'items' adds sub-tasks: a plain to-do becomes a group (James, 2026-12-17).
export const TODO_ACTIONS = ['done', 'snooze', 'due', 'priority', 'items', 'pin', 'photo', 'tags', 'colour', 'copy', 'share', 'format'] as const
export type TodoAction = (typeof TODO_ACTIONS)[number]
export const DEFAULT_TODO_ACTIONS: readonly TodoAction[] = ['done', 'snooze', 'due']

// 'place' is directions (or, with no address yet, roughly where you are).
export const PLACE_ACTIONS = ['place', 'call', 'web', 'pin', 'photo', 'tags', 'colour', 'share', 'copy', 'format'] as const
export type PlaceAction = (typeof PLACE_ACTIONS)[number]
export const DEFAULT_PLACE_ACTIONS: readonly PlaceAction[] = ['place', 'call', 'web']

/**
 * A row is its four places in order, a button or `null` for a "+" (James,
 * 2026-10-27: "allow them to … change position of the + as well"), so a "+"
 * can stand anywhere, not only at the end.
 */
export type Slots<K extends string> = (K | null)[]

/**
 * A stored row made safe: known buttons, each once, gaps kept where they were,
 * four places exactly. Unset is the default. An unknown or repeated button is
 * dropped, not left as a gap.
 */
export function normaliseActions<K extends string>(raw: unknown, all: readonly K[], fallback: readonly K[], oldDefaults: readonly (readonly (K | null)[])[] = []): Slots<K> {
  // An earlier default, never rearranged, is read as unset: today's default
  // is what that person would have had.
  const stored: unknown[] | null = Array.isArray(raw) ? raw : null
  if (stored && oldDefaults.some((d) => stored.length === d.length && stored.every((k, i) => k === d[i]))) raw = undefined
  const list: Slots<K> = Array.isArray(raw) ? [] : [...fallback]
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (x === null) list.push(null)
      else if ((all as readonly unknown[]).includes(x) && !list.includes(x as K)) list.push(x as K)
    }
  }
  // A row kept from when there were four places can hold one button too
  // many: its gaps go first, so every button chosen on purpose that fits is
  // kept, and the one left over is still a tap away under the "…".
  const buttons = list.filter((k) => k !== null).length
  const row = (buttons >= QUICK_SLOTS ? list.filter((k) => k !== null) : list).slice(0, QUICK_SLOTS)
  while (row.length < QUICK_SLOTS) row.push(null)
  return row
}

/**
 * A note row stored when there were five places can hold one too many. Copy
 * goes first when Copy and delete is there too: that was added on purpose,
 * and it copies as well.
 */
export function normaliseQuickActions(raw: unknown): Slots<QuickAction> {
  const over = Array.isArray(raw) && raw.filter((k) => k !== null).length > QUICK_SLOTS && raw.includes('copyDelete')
  return normaliseActions(over ? (raw as unknown[]).filter((k) => k !== 'copy') : raw, NOTE_ACTIONS, DEFAULT_QUICK_ACTIONS, [
    ['contacts', 'place', 'remind', null],
    ['contacts', 'remind', null],
  ])
}
export const normaliseContactActions = (raw: unknown) =>
  normaliseActions(raw, CONTACT_ACTIONS, DEFAULT_CONTACT_ACTIONS, [
    ['call', 'message', 'share', null],
    ['call', 'message', null],
  ])
export const normaliseTodoActions = (raw: unknown) => normaliseActions(raw, TODO_ACTIONS, DEFAULT_TODO_ACTIONS, [['done', 'snooze', null]])
export const normalisePlaceActions = (raw: unknown) => normaliseActions(raw, PLACE_ACTIONS, DEFAULT_PLACE_ACTIONS, [['place', 'call', null]])

/**
 * The held place (a button, or a "+": James, 2026-10-27 "tap and hold to drag
 * a + also") taken to place `to`. Onto a "+", the two swap, so a button
 * dropped there leaves a "+" where it was. Onto a button, it slides in there
 * and the rest close up behind it.
 */
export function moveSlot<K extends string>(slots: Slots<K>, from: number, to: number): Slots<K> {
  if (from === to || from < 0 || to < 0 || from >= slots.length || to >= slots.length) return slots
  const next = [...slots]
  if (next[to] === null) {
    ;[next[from], next[to]] = [next[to], next[from]]
    return next
  }
  const [held] = next.splice(from, 1)
  next.splice(to, 0, held)
  return next
}

/** The buttons not shown, in their usual order: what a "+" offers. */
export function hiddenActions<K extends string>(all: readonly K[], shown: Slots<K>): K[] {
  return all.filter((k) => !shown.includes(k))
}
