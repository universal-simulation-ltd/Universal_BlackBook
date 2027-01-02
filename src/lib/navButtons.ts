// Your own buttons on the tab bar (James, 2026-12-30: "create your own nav bar
// icon which allows you to set default filters e.g. I want the default todo tab
// and then I want a work nav button that opens todo in the matrix view"). Each
// opens a tab on a view and filters of its own; the tab's own button is as it
// was. Kept in Tune's settings, so they sync.
import { TABS, type Tab } from './tabs'

/** The tabs a button may open: the ones with a view or a filter to set. */
export const NAV_TABS = ['todos', 'notes', 'routines', 'contacts', 'places'] as const satisfies readonly Tab[]
export type NavTab = (typeof NAV_TABS)[number]

/** Each tab's views, and the useOrder id that holds them (To-do's and Notes' Order by, Routines' View). */
export const NAV_VIEWS: Record<NavTab, { id: string; views: readonly string[] } | null> = {
  todos: { id: 'todo-order', views: ['yours', 'tag', 'name', 'date', 'deadline', 'matrix'] },
  notes: { id: 'note-order', views: ['yours', 'date', 'name'] },
  routines: { id: 'routines-view', views: ['commitments', 'schedule', 'dinners'] },
  contacts: null,
  places: null,
}

export const NAV_ICONS = ['star', 'work', 'home', 'heart', 'cart', 'school', 'fitness', 'calendar', 'flag', 'money', 'travel', 'food'] as const
export type NavIcon = (typeof NAV_ICONS)[number]

export interface NavButton {
  id: string
  /** Empty: the bar says its view, or its tab. */
  name: string
  icon: NavIcon
  tab: NavTab
  /** One of its tab's views; absent, the tab's own default. */
  view?: string
  tagIds: string[]
  /** Notes: just this template's. To-do: just this kind's. */
  templateId?: string
  /** Its place in the bar, counted among every button shown. */
  pos: number
}

export const NAV_LIMITS = { buttons: 4, name: 24, tags: 50 }

const isNavTab = (v: unknown): v is NavTab => (NAV_TABS as readonly unknown[]).includes(v)

/** From storage or another device: anything malformed dropped. */
export function normaliseNavButtons(raw: unknown): NavButton[] {
  if (!Array.isArray(raw)) return []
  const out: NavButton[] = []
  for (const v of raw) {
    if (!v || typeof v !== 'object' || out.length >= NAV_LIMITS.buttons) continue
    const r = v as Record<string, unknown>
    if (typeof r.id !== 'string' || !r.id || r.id.length > 100 || (TABS as readonly string[]).includes(r.id) || out.some((b) => b.id === r.id) || !isNavTab(r.tab)) continue
    out.push({
      id: r.id,
      name: typeof r.name === 'string' ? r.name.slice(0, NAV_LIMITS.name) : '',
      icon: (NAV_ICONS as readonly unknown[]).includes(r.icon) ? (r.icon as NavIcon) : 'star',
      tab: r.tab,
      ...(typeof r.view === 'string' && NAV_VIEWS[r.tab]?.views.includes(r.view) ? { view: r.view } : {}),
      tagIds: Array.isArray(r.tagIds) ? r.tagIds.filter((x): x is string => typeof x === 'string').slice(0, NAV_LIMITS.tags) : [],
      ...((r.tab === 'notes' || r.tab === 'todos') && typeof r.templateId === 'string' ? { templateId: r.templateId } : {}),
      pos: typeof r.pos === 'number' && Number.isInteger(r.pos) && r.pos >= 0 ? r.pos : 99,
    })
  }
  return out
}

/** The bar: the shown tabs in their order, each button at its place among them. */
export function barOrder(tabs: readonly Tab[], buttons: readonly NavButton[]): string[] {
  const out: string[] = [...tabs]
  for (const b of [...buttons].sort((x, y) => x.pos - y.pos)) out.splice(Math.min(b.pos, out.length), 0, b.id)
  return out
}

/** A bar somebody re-ordered, as the tabs' order and each button's new place. */
export function fromBar(bar: readonly string[], buttons: readonly NavButton[]): { tabs: Tab[]; buttons: NavButton[] } {
  return {
    tabs: bar.filter((x): x is Tab => (TABS as readonly string[]).includes(x)),
    buttons: buttons.map((b) => (bar.includes(b.id) ? { ...b, pos: bar.indexOf(b.id) } : b)),
  }
}
