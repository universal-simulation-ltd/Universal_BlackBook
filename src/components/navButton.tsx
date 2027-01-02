import { createContext, useLayoutEffect, useState } from 'react'
import { NAV_VIEWS, type NavButton, type NavIcon, type NavTab } from '../lib/navButtons'
import { useSettingsStore } from '../stores/settingsStore'
import { useTodoStore } from '../stores/todoStore'
import { useNoteStore } from '../stores/noteStore'
import { usePlaceStore } from '../stores/placeStore'
import { useBookStore } from '../stores/bookStore'
import type { Key, Translator } from '../i18n'

/**
 * The view the button on show opens its tab on (lib/navButtons.ts), for
 * useOrder, which holds To-do's and Notes' Order by and Routines' View.
 */
export const NavView = createContext<{ id: string; view: string } | null>(null)

type Filters = { tagIds: string[]; hiddenTagIds?: string[]; templateId?: string | null }

function readFilters(tab: NavTab): Filters {
  if (tab === 'todos') return { tagIds: useTodoStore.getState().tagFilter, templateId: useTodoStore.getState().kindFilter }
  if (tab === 'places') return { tagIds: usePlaceStore.getState().tagFilter }
  if (tab === 'notes') return { tagIds: useNoteStore.getState().tagFilter, templateId: useNoteStore.getState().templateFilter }
  if (tab === 'contacts') {
    const { tagIds, hiddenTagIds } = useBookStore.getState().query
    return { tagIds, hiddenTagIds }
  }
  return { tagIds: [] }
}

function writeFilters(tab: NavTab, f: Filters) {
  if (tab === 'todos') useTodoStore.setState({ tagFilter: f.tagIds, kindFilter: f.templateId ?? null })
  else if (tab === 'places') usePlaceStore.getState().setTagFilter(f.tagIds)
  else if (tab === 'notes') useNoteStore.setState({ tagFilter: f.tagIds, templateFilter: f.templateId ?? null })
  else if (tab === 'contacts') useBookStore.getState().setQuery({ tagIds: f.tagIds, hiddenTagIds: f.hiddenTagIds ?? [] })
}

/**
 * Which of your own buttons is on show, for both shells (App, NativeApp). While
 * one is, its tab has the button's filters; leaving it puts the tab's own back,
 * so the plain tab is always as it was left. `viewKey` remounts the tab's view,
 * which reads its order once, as it opens.
 */
export function useNavButton() {
  const buttons = useSettingsStore((s) => s.navButtons)
  const [id, setId] = useState<string | null>(null)
  const active = buttons.find((b) => b.id === id) ?? null
  const key = active ? JSON.stringify([active.id, active.tab, active.view, active.tagIds, active.templateId]) : ''
  useLayoutEffect(() => {
    if (!active) return
    const before = readFilters(active.tab)
    writeFilters(active.tab, { tagIds: active.tagIds, templateId: active.templateId })
    return () => writeFilters(active.tab, before)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is what in it matters here
  }, [key])
  const views = active && NAV_VIEWS[active.tab]
  return {
    buttons,
    active,
    open: setId,
    viewKey: key || 'tab',
    view: views && active?.view ? { id: views.id, view: active.view } : null,
  }
}

const VIEW_LABEL: Record<string, Key> = {
  'todos:yours': 'todo.order_yours',
  'todos:tag': 'todo.order_tag',
  'todos:name': 'todo.order_name',
  'todos:date': 'notes.order_date',
  'todos:deadline': 'todo.deadline',
  'todos:matrix': 'todo.order_matrix',
  'notes:yours': 'todo.order_yours',
  'notes:date': 'notes.order_date',
  'notes:name': 'todo.order_name',
  'routines:commitments': 'routine.view_commitments',
  'routines:schedule': 'routine.view_schedule',
  'routines:dinners': 'routine.view_dinners',
}
export const NAV_TAB_LABEL: Record<NavTab, Key> = { todos: 'tab_todos', notes: 'tab_notes', routines: 'tab_routines', contacts: 'tab_contacts', places: 'tab_places' }
export const navViewLabel = (t: Translator, tab: NavTab, view: string) => t(VIEW_LABEL[`${tab}:${view}`])

/** What the bar calls it: its name, else its view's, else its tab's. */
export function navName(t: Translator, b: NavButton): string {
  return b.name.trim() || (b.view ? navViewLabel(t, b.tab, b.view) : t(NAV_TAB_LABEL[b.tab]))
}

const PATHS: Record<NavIcon, string> = {
  star: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.5Z',
  work: 'M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM8.5 8V5.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1V8M3 13h18M12 12v2',
  home: 'm3.5 11.5 8.5-7.5 8.5 7.5M6 9.5V20h12V9.5M10 20v-5.5h4V20',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z',
  cart: 'M3 4.5h2.5l2.2 10.5h10l2-7.5H6.2M9 19.5h.01M16.5 19.5h.01',
  school: 'm12 5 9.5 4.5L12 14 2.5 9.5 12 5ZM6.5 11.5V16c1.5 1.7 3.3 2.5 5.5 2.5s4-.8 5.5-2.5v-4.5M21.5 9.5V15',
  fitness: 'M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10',
  calendar: 'M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1ZM4 10h16M8.5 3.5v4M15.5 3.5v4',
  flag: 'M6 21V4M6 5c4-2.5 7 2.5 12 0v9c-5 2.5-8-2.5-12 0',
  money: 'M4 6.5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM6 12h.01M18 12h.01',
  travel: 'M20.5 3.5 3.5 10.5l6.5 3.5 3.5 6.5 7-17ZM10 14l4.5-4.5',
  food: 'M7 3.5v17M4.5 3.5V8A2.5 2.5 0 0 0 7 10.5 2.5 2.5 0 0 0 9.5 8V3.5M17 20.5v-17c-2.5 1.500-3.5 4-3.5 7.500v2.5H17',
}

export function NavGlyph({ icon, className = 'h-6 w-6' }: { icon: NavIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[icon]} />
    </svg>
  )
}
