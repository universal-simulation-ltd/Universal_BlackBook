import { TABS, type Tab } from './tabs'

/**
 * The tabs the landing screen shows, in their order, given the switch for
 * each (Tune this app ▸ Tab order's eye, or the phone's bin); the website
 * always has Contacts.
 */
export function availableTabs(emailLists: boolean, todos: boolean, notes = false, order: readonly Tab[] = TABS, contacts = true, places = false, routines = false): Tab[] {
  const on: Record<Tab, boolean> = { contacts, places, lists: emailLists, todos, notes, routines }
  return order.filter((t) => on[t])
}
