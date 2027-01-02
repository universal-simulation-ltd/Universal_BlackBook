// A phone build from before a field existed drops it from every entry when it
// saves the online copy, not just from the ones it changed. keepSchedule
// (lib/schedule.ts) puts a routine's day back; this does it for what was added
// on 2027-01-02. The same edit (id and edit time) with a field missing was
// dropped, not changed: every change here moves the edit time. So this device's
// value stays, and goes back up with its next save. An entry the old build
// itself changed has a newer edit time and is taken as it is.

import type { Dinner } from './dinners'
import type { Todo } from './todos'

function keepFields<T extends { id: string; updatedAt: number }>(online: T[], here: T[], keys: readonly (keyof T)[]): T[] {
  const mine = new Map(here.map((x) => [x.id, x]))
  return online.map((o) => {
    const h = mine.get(o.id)
    if (!h || h.updatedAt !== o.updatedAt) return o
    const lost = keys.filter((k) => o[k] === undefined && h[k] !== undefined)
    return lost.length ? { ...o, ...Object.fromEntries(lost.map((k) => [k, h[k]])) } : o
  })
}

/** A to-do's kind and its values. */
export const keepKinds = (online: Todo[], here: Todo[]) => keepFields(online, here, ['templateId', 'fields'])

/** What goes with a dinner, its shopping marks, and the day's other meals. */
export const keepMeals = (online: Dinner[], here: Dinner[]) => keepFields(online, here, ['items', 'buy', 'got', 'more'])
