import { DIGEST_DEFAULT_AT, toDigestAt } from '../lib/todoDigest'
import { BIRTHDAY_DEFAULT_AT } from '../lib/birthdayAlerts'
import { normaliseOrderChips, type OrderChips } from '../lib/orderChips'
import { create } from 'zustand'
import { normaliseNavButtons, type NavButton } from '../lib/navButtons'
import { FORM_FIELDS, type FormField } from '../lib/formFields'
import { normaliseOrder, TABS, type Tab } from '../lib/tabs'
import { normaliseContactActions, normalisePlaceActions, normaliseQuickActions, normaliseTodoActions, type ContactAction, type PlaceAction, type QuickAction, type Slots, type TodoAction } from '../lib/quickActions'
import { clearFoldDefaults } from '../lib/folds'
import { normaliseShownFields, parseLook, type Look } from '../lib/tuning'
import { normaliseMatrixNames, type MatrixNames } from '../lib/matrixNames'

/**
 * The app's own switches, shown in the SDK's ⚙ menu ▸ App preferences
 * (owner's request, 2026-09-17).
 *
 * Kept in localStorage, and — signed in with the online copy on — carried to
 * the account's other devices with it (James, 2026-10-30: "My settings should
 * be synced from mobile to web, everything on tune this app"): the newest
 * change wins, by `tunedAt` (lib/tuning.ts, lib/tabs.ts). Unreadable storage
 * (private window, blocked site data) just means the defaults.
 *
 * ⚠️ Every TICK BOX starts unticked: Email lists is off by default; To-do and
 * Notes are on, and their boxes say "Hide …", bound inverted (2026-10-23).
 */
export interface Settings {
  /** Add new ▸ Email list, and Copy emails / Export CSV above the list. */
  emailLists: boolean
  /** The To-do tab beside Contacts (2026-09-27). */
  todos: boolean
  /** The Notes tab beside Contacts (2026-10-23). */
  notes: boolean
  /**
   * The Contacts tab itself, on the phone (James, 2026-10-26: "Allow the user
   * to hide the contacts tab too"). On by default; the book is still there —
   * a note's linked people, Move and search all reach it. The website always
   * shows Contacts.
   */
  contacts: boolean
  /** The Places tab beside Contacts (2026-11-19). On by default, like To-do and Notes. */
  places: boolean
  /** The Routines tab (2026-12-15). On by default, like Places. */
  routines: boolean
  /**
   * The optional fields a NEW contact's form shows straight away; the rest
   * wait under "More" (owner's request, 2026-09-29: "select which fields are
   * shown by default and which are in the more area"). Empty, the default, is
   * the form as it always was: Name and Notes, and everything else under More.
   * A field that already holds something shows regardless.
   */
  shownFields: FormField[]
  /**
   * Phone notifications name who or what they are about (James, 2026-10-25).
   * Off, the default, a reminder on the lock screen says only "You have a
   * reminder": nothing private shows to whoever glances at the phone.
   */
  notifyDetails: boolean
  /**
   * The tabs' order (hold a tab and drag, or Tune this app ▸ Tab order;
   * 2026-10-25). Every tab is in it, shown or hidden, so a tab turned back on
   * returns to its place. Tune is always last and not in here.
   */
  tabOrder: Tab[]
  /**
   * New notes' and contacts' locations start at the nearest town to where the
   * device is (2026-10-25), worked out on the device. Off to start.
   */
  fillLocation: boolean
  /**
   * The buttons across the top of a note, in order (James, 2026-10-26: hold
   * and drag to move one, drop it on the bin to take it off, "+" in an empty
   * place to put one back). Only the ones shown are in here.
   */
  noteActions: Slots<QuickAction>
  /** The same for a contact's row (2026-10-27): its own order and its own pick. */
  contactActions: Slots<ContactAction>
  /** The same for a to-do's page (James, 2026-11-30). */
  todoActions: Slots<TodoAction>
  /** And for a place's page (2026-11-30). */
  placeActions: Slots<PlaceAction>
  /**
   * Signed in, the top bar says "Your Book" instead of "Bradley's Book"
   * (James, 2026-10-27: hold the name at the top to choose). Off to start.
   */
  bookYours: boolean
  /**
   * Shake the phone on the To-do tab to clear the done ones, with Undo (James,
   * 2026-11-18: "Add an option to shake to clear the done todo items"). Off to
   * start, and this device's alone: a shake is a thing a phone does.
   */
  shakeClear: boolean
  /**
   * Prepare for tomorrow (James, 2026-12-14: its own switch under Show today's
   * tasks): with nothing left for today, the Today block turns to tomorrow's
   * deadlines. Off to start.
   */
  prepareTomorrow: boolean
  /**
   * The daily to-do notification (James, 2026-12-15), at `todoDigestAt`
   * (`HH:mm`, 8am to start): how many to-dos are due today and tomorrow. Off to
   * start, and this phone's alone, as its notifications are (lib/todoDigest.ts).
   */
  todoDigest: boolean
  todoDigestAt: string
  /**
   * A notification on each birthday (lib/birthdayAlerts.ts), at
   * `birthdayNotifyAt`. Off to start, and this phone's alone.
   */
  birthdayNotify: boolean
  birthdayNotifyAt: string
  /**
   * The Today and Ongoing blocks show in Order by ▸ Deadline; pinned (each
   * block's own pin, James, 2026-12-14), at the top of every order. Off to start.
   */
  todayPinned: boolean
  ongoingPinned: boolean
  /**
   * Each Order by row's chips as dragged and binned (lib/orderChips.ts,
   * James, 2026-12-14). Empty: every row as the app lists it.
   */
  orderChips: OrderChips
  /** Your own buttons on the tab bar (James, 2026-12-30; lib/navButtons.ts). None to start. */
  navButtons: NavButton[]
  /**
   * Your own names for the matrix's four boxes and its two axes (James,
   * 2026-12-10; lib/matrixNames.ts). Empty, the default: the usual names.
   */
  matrixNames: MatrixNames
  /**
   * This app's colour scheme and language (its own, over the suite's) and the
   * tab it opens on, as useTuneLook last copied them. No longer written: since
   * @unisim/sdk 0.229.0 the SDK syncs these itself (components/tuneLook.ts).
   * Kept so a vault that carries one still parses.
   */
  look: Look | null
  /**
   * When anything in Tune this app last changed here (James, 2026-10-30; the
   * tabs alone, as `tabsAt`, until the rest joined them the same day). The
   * online copy carries the settings with this stamp and the newer side wins.
   * 0: never changed on this device, so any synced settings beat the defaults.
   */
  tunedAt: number
}

/** The switches that go to the account's other devices; a change to one is stamped. */
const SYNCED_KEYS = ['tabOrder', 'emailLists', 'todos', 'notes', 'contacts', 'places', 'routines', 'shownFields', 'notifyDetails', 'fillLocation', 'noteActions', 'contactActions', 'todoActions', 'placeActions', 'matrixNames', 'prepareTomorrow', 'todayPinned', 'ongoingPinned', 'orderChips', 'navButtons', 'look'] as const

const KEY = 'blackbook.settings'
// To-do and Notes are ON by default, Email lists off (James, 2026-10-23: "have
// all active as default except email lists"). Their tick boxes are worded as
// opt-outs ("Hide the To-do tab"), so every box still starts unticked.
const DEFAULTS: Settings = { emailLists: false, todos: true, notes: true, contacts: true, places: true, routines: true, shownFields: [], notifyDetails: false, tabOrder: [...TABS], fillLocation: false, noteActions: normaliseQuickActions(undefined), contactActions: normaliseContactActions(undefined), todoActions: normaliseTodoActions(undefined), placeActions: normalisePlaceActions(undefined), bookYours: false, shakeClear: false, prepareTomorrow: false, todoDigest: false, todoDigestAt: DIGEST_DEFAULT_AT, birthdayNotify: false, birthdayNotifyAt: BIRTHDAY_DEFAULT_AT, todayPinned: false, ongoingPinned: false, orderChips: {}, navButtons: [], matrixNames: {}, look: null, tunedAt: 0 }
/**
 * The stored shape's version. 1 (no `v`) wrote every switch whenever any one
 * changed, so a stored `false` for To-do or Notes cannot be told from "never
 * touched": both read as unset now, i.e. on. A stored `true` stays on.
 */
const VERSION = 2

function stamp(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    return {
      emailLists: raw.emailLists === true,
      // Version 2 stores the choice; version 1's `false` was the old default.
      todos: (raw as { v?: number }).v === VERSION ? raw.todos !== false : true,
      notes: (raw as { v?: number }).v === VERSION ? raw.notes !== false : true,
      contacts: raw.contacts !== false,
      places: raw.places !== false,
      routines: raw.routines !== false,
      // Kept in FORM_FIELDS order whatever order they were ticked in, and
      // anything unknown (a field since removed) dropped.
      shownFields: normaliseShownFields(raw.shownFields),
      notifyDetails: raw.notifyDetails === true,
      tabOrder: normaliseOrder(raw.tabOrder),
      fillLocation: raw.fillLocation === true,
      noteActions: normaliseQuickActions(raw.noteActions),
      contactActions: normaliseContactActions(raw.contactActions),
      todoActions: normaliseTodoActions(raw.todoActions),
      placeActions: normalisePlaceActions(raw.placeActions),
      bookYours: raw.bookYours === true,
      shakeClear: raw.shakeClear === true,
      prepareTomorrow: raw.prepareTomorrow === true,
      todoDigest: raw.todoDigest === true,
      todoDigestAt: toDigestAt(raw.todoDigestAt),
      birthdayNotify: raw.birthdayNotify === true,
      birthdayNotifyAt: raw.birthdayNotifyAt ? toDigestAt(raw.birthdayNotifyAt) : BIRTHDAY_DEFAULT_AT,
      todayPinned: raw.todayPinned === true,
      ongoingPinned: raw.ongoingPinned === true,
      orderChips: normaliseOrderChips(raw.orderChips),
      navButtons: normaliseNavButtons(raw.navButtons),
      matrixNames: normaliseMatrixNames(raw.matrixNames),
      look: parseLook(raw.look) ?? null,
      tunedAt: stamp(raw.tunedAt) ?? stamp((raw as { tabsAt?: unknown }).tabsAt) ?? 0,
    }
  } catch {
    return DEFAULTS
  }
}

interface SettingsState extends Settings {
  set: (patch: Partial<Settings>) => void
  /** Show or fold one field on a new contact's form. */
  toggleField: (field: FormField, shown: boolean) => void
  /**
   * "Tune this app" opened from inside the app rather than from the ⚙ menu —
   * the contact form's Customise button. Not saved: it is a dialog being open.
   * `focus` names the section to scroll to.
   */
  tune: { focus: 'fields' | 'matrix' | null } | null
  openTune: (focus?: 'fields' | 'matrix') => void
  closeTune: () => void
  /**
   * Tune this app ▸ Reset to defaults (SDK 0.170): every switch back to off
   * and the contact form back to Name and Notes. Nothing in the book changes —
   * a To-do list with the tab turned off is kept, as it always is.
   */
  reset: () => void
  /**
   * Another account's book is taking over this device: the settings that go to
   * an account's other devices return to the defaults, UNSTAMPED, so they are
   * neither shown to nor uploaded for the new one. This device's own switches
   * (alerts, shake to clear) stay.
   */
  forAnotherAccount: () => void
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...load(),
  set: (patch) => {
    // A change made here is stamped so it wins over older settings from
    // another device; settings arriving FROM another device bring their own.
    const tuned = patch.tunedAt === undefined && SYNCED_KEYS.some((k) => k in patch)
    set(tuned ? { ...patch, tunedAt: Date.now() } : patch)
    try {
      const { emailLists, todos, notes, contacts, places, routines, shownFields, notifyDetails, tabOrder, fillLocation, noteActions, contactActions, todoActions, placeActions, bookYours, shakeClear, prepareTomorrow, todoDigest, todoDigestAt, birthdayNotify, birthdayNotifyAt, todayPinned, ongoingPinned, orderChips, navButtons, matrixNames, look, tunedAt } = get()
      localStorage.setItem(
        KEY,
        JSON.stringify({ v: VERSION, emailLists, todos, notes, contacts, places, routines, shownFields, notifyDetails, tabOrder, fillLocation, noteActions, contactActions, todoActions, placeActions, bookYours, shakeClear, prepareTomorrow, todoDigest, todoDigestAt, birthdayNotify, birthdayNotifyAt, todayPinned, ongoingPinned, orderChips, navButtons, matrixNames, look, tunedAt }),
      )
    } catch {
      // See the note above: the switch still works until the app is closed.
    }
  },
  toggleField: (field, shown) => {
    const next = new Set(get().shownFields)
    if (shown) next.add(field)
    else next.delete(field)
    get().set({ shownFields: FORM_FIELDS.filter((f) => next.has(f)) })
  },
  tune: null,
  openTune: (focus) => set({ tune: { focus: focus ?? null } }),
  closeTune: () => set({ tune: null }),
  forAnotherAccount: () => {
    get().set({ ...Object.fromEntries(SYNCED_KEYS.map((k) => [k, DEFAULTS[k]])), tunedAt: 0 })
  },
  reset: () => {
    set({
      ...DEFAULTS,
      tabOrder: [...TABS],
      noteActions: normaliseQuickActions(undefined),
      contactActions: normaliseContactActions(undefined),
      todoActions: normaliseTodoActions(undefined),
      placeActions: normalisePlaceActions(undefined),
      matrixNames: {},
      orderChips: {},
    })
    // And what a long press on a fold made the default (lib/folds.ts).
    clearFoldDefaults()
    try {
      localStorage.removeItem(KEY)
    } catch {
      // Unreadable storage already means the defaults.
    }
    // The defaults are settings like any other: stamped, so they go to the
    // other devices rather than being overwritten by older ones.
    get().set({ tunedAt: Date.now() })
  },
}))
