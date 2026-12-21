import { describe, expect, it } from 'vitest'
import { addDays, dayBlock, compareDaily, compareOpen, compareSnoozed, daysUntil, renewDaily, isSnoozed, snoozeChoices, dueLabel, dueShort, groupProgress, matchesTodo, mergeTodos, moveTodo, toTodo, toTodos, withItemAdded, withItemBack, withItemDone, withItemMoved, withItemRenamed, compareTodoName, groupTodosByTag, groupByQuadrant, matrixBoxOf, quadrantMarks, quadrantOf, withQuadrant, periodLastDays, deadlineBoxOf, groupByDeadline, type Todo } from './todos'
import { parseBackup } from './backup'

const today = { year: 2026, month: 9, day: 27 }
const todo = (over: Partial<Todo> = {}): Todo => ({
  id: 't1',
  title: 'Book the MOT',
  details: '',
  tagIds: [],
  createdAt: 1,
  updatedAt: 1,
  ...over,
})

describe('reading a to-do back', () => {
  it('drops junk rows and bad dates rather than throwing', () => {
    expect(toTodos([null, { id: '' }, { id: 'a', title: 'x', due: '2026-02-30' }, 'nope'])).toEqual([
      expect.objectContaining({ id: 'a', due: undefined }),
    ])
    expect(toTodos(undefined)).toEqual([])
  })

  it('keeps a real deadline, tags and done', () => {
    expect(toTodo({ id: 'a', title: 'x', due: '2028-02-29', tagIds: ['g', 3], doneAt: 5 })).toMatchObject({
      due: '2028-02-29',
      tagIds: ['g'],
      doneAt: 5,
    })
  })
})

describe('deadlines', () => {
  it('counts days across a month end', () => {
    expect(daysUntil('2026-10-02', today)).toBe(5)
    expect(daysUntil('2026-09-25', today)).toBe(-2)
  })

  it('says it in words', () => {
    expect(dueLabel('2026-09-26', today)).toBe('Overdue by 1 day')
    expect(dueLabel('2026-09-27', today)).toBe('Due today')
    expect(dueLabel('2026-09-28', today)).toBe('Due tomorrow')
    expect(dueLabel('2026-10-04', today)).toBe('Due in 7 days')
    expect(dueLabel('2026-11-04', today)).toBe('Due 4 Nov')
    expect(dueLabel('2027-01-04', today)).toBe('Due 4 Jan 2027')
  })

  it('sorts soonest first, with no deadline last and newest first', () => {
    const list = [
      todo({ id: 'none-old', createdAt: 1 }),
      todo({ id: 'later', due: '2026-12-01' }),
      todo({ id: 'none-new', createdAt: 9 }),
      todo({ id: 'overdue', due: '2026-09-01' }),
    ].sort(compareOpen)
    expect(list.map((t) => t.id)).toEqual(['overdue', 'later', 'none-new', 'none-old'])
  })
})

describe('merging two devices', () => {
  it('keeps both sides, the newer edit winning, and follows a tag remap', () => {
    const online = [todo({ id: 'a', title: 'old', updatedAt: 1 }), todo({ id: 'b' })]
    const local = [todo({ id: 'a', title: 'new', updatedAt: 2 }), todo({ id: 'c', tagIds: ['local-fam'] })]
    const merged = mergeTodos(online, local, new Map([['local-fam', 'online-fam']]))
    expect(merged.map((t) => [t.id, t.title])).toEqual([
      ['a', 'new'],
      ['b', 'Book the MOT'],
      ['c', 'Book the MOT'],
    ])
    expect(merged[2].tagIds).toEqual(['online-fam'])
  })
})

const td = (id: string, p: Partial<Todo> = {}): Todo => ({ id, title: id, details: '', tagIds: [], createdAt: 1, updatedAt: 1, ...p })
const order = (list: Todo[]) => [...list].sort(compareOpen).map((t) => t.id)

describe('to-do order and pins (2026-10-25)', () => {
  it('pinned first, then never-dragged ones by deadline, then the hand-made order', () => {
    const list = [
      td('a', { rank: 1 }),
      td('b', { rank: 0 }),
      td('c', { due: '2026-11-01' }),
      td('d', { pinnedAt: 5 }),
      td('e', { pinnedAt: 9 }),
    ]
    expect(order(list)).toEqual(['e', 'd', 'c', 'b', 'a'])
  })

  it('moving one numbers its group afresh and leaves the other group alone', () => {
    const list = [td('a'), td('b', { createdAt: 2 }), td('c', { createdAt: 3 }), td('p', { pinnedAt: 4 })]
    // Shown: p | c b a (newest first). Drag a above c.
    const changed = moveTodo(list, 'a', 'c', false, 50)
    const next = list.map((t) => changed.find((x) => x.id === t.id) ?? t)
    expect(order(next)).toEqual(['p', 'a', 'c', 'b'])
    expect(changed.every((t) => t.updatedAt === 50)).toBe(true)
    expect(changed.some((t) => t.id === 'p')).toBe(false)
    // Into the pinned group it cannot go: it lands at the top of its own.
    const again = moveTodo(next, 'b', 'p', false, 60)
    const after = next.map((t) => again.find((x) => x.id === t.id) ?? t)
    expect(order(after)).toEqual(['p', 'b', 'a', 'c'])
    expect(moveTodo(next, 'a', 'a', true)).toEqual([])
  })

  it('pin and order survive storage and a backup file', () => {
    expect(toTodo({ id: 'x', title: 'X', pinnedAt: 7, rank: 2 })).toMatchObject({ pinnedAt: 7, rank: 2 })
    expect(toTodo({ id: 'x', title: 'X', pinnedAt: 'no', rank: NaN })).not.toHaveProperty('rank')
    const data = parseBackup({ contacts: [], todos: [{ id: 't1', title: 'T', pinnedAt: Date.UTC(2026, 0, 1), rank: 3 }] })!
    expect(data.todos[0]).toMatchObject({ pinnedAt: Date.UTC(2026, 0, 1), rank: 3 })
  })
})

describe('groups (2026-10-30)', () => {
  const group = todo({ items: [{ id: 'a', title: 'Bread' }, { id: 'b', title: 'Milk' }] })

  it('reads its items, and an ordinary to-do stays one', () => {
    const read = toTodo({ ...group, items: [...group.items!, { id: '', title: 'x' }, 'junk'] })!
    expect(read.items).toEqual(group.items)
    expect(toTodo(todo())).not.toHaveProperty('items')
    expect(toTodo({ ...todo(), items: [] })!.items).toEqual([])
  })

  it('the last item ticked ticks the group; unticking one opens it again', () => {
    const one = withItemDone(group, 'a', true, 10)
    expect(one.doneAt).toBeUndefined()
    expect(groupProgress(one)).toEqual({ done: 1, count: 2 })
    const both = withItemDone(one, 'b', true, 20)
    expect(both.doneAt).toBe(20)
    const reopened = withItemDone(both, 'a', false, 30)
    expect(reopened.doneAt).toBeUndefined()
    expect(reopened.items![0]).not.toHaveProperty('doneAt')
  })

  it('an ongoing group stays open with every item ticked, through rename and Undo too', () => {
    const client = { ...group, ongoing: true as const }
    const both = withItemDone(withItemDone(client, 'a', true, 10), 'b', true, 20)
    expect(both.doneAt).toBeUndefined()
    expect(groupProgress(both)).toEqual({ done: 2, count: 2 })
    // Ticked as a whole (the to-do's own tick), unticking an item still opens it.
    const finished = { ...both, doneAt: 25 }
    expect(withItemDone(finished, 'a', false, 30).doneAt).toBeUndefined()
    // Renaming the last open item away, or an Undo, never finishes it either.
    const oneLeft = withItemDone(client, 'a', true, 10)
    expect(withItemRenamed(oneLeft, 'b', '', 20).doneAt).toBeUndefined()
    expect(withItemBack(both, { id: 'c', title: 'Call', doneAt: 5 }, 9, 30).doneAt).toBeUndefined()
    // The mark survives a read from sync and from a backup.
    expect(toTodo(client)!.ongoing).toBe(true)
    expect(toTodo(group)).not.toHaveProperty('ongoing')
  })

  it('an item renamed in the list keeps its place and tick; the same name is no change', () => {
    const ticked = withItemDone(group, 'a', true, 10)
    const renamed = withItemRenamed(ticked, 'a', '  Sourdough   loaf ', 20)
    expect(renamed.items).toEqual([{ id: 'a', title: 'Sourdough loaf', doneAt: 10 }, { id: 'b', title: 'Milk' }])
    expect(renamed.updatedAt).toBe(20)
    expect(withItemRenamed(group, 'a', ' Bread ', 30)).toBe(group)
    expect(withItemRenamed(group, 'gone', 'X', 30)).toBe(group)
  })

  it('rubbed out, an item goes; a group left all ticked is ticked, and Undo puts it back open', () => {
    const one = withItemDone(group, 'a', true, 10)
    const left = withItemRenamed(one, 'b', '   ', 20)
    expect(left.items).toEqual([{ id: 'a', title: 'Bread', doneAt: 10 }])
    expect(left.doneAt).toBe(20)
    const back = withItemBack(left, { id: 'b', title: 'Milk' }, 1, 30)
    expect(back.items!.map((i) => i.id)).toEqual(['a', 'b'])
    expect(back.doneAt).toBeUndefined()
    // The last item out leaves an empty group, open, to add to again.
    const empty = withItemRenamed(todo({ items: [{ id: 'z', title: 'Only' }] }), 'z', '', 40)
    expect(empty.items).toEqual([])
    expect(empty.doneAt).toBeUndefined()
    // Back at the front, and never twice.
    expect(withItemBack(group, { id: 'a', title: 'Bread' }, 0, 50).items!.map((i) => i.id)).toEqual(['a', 'b'])
  })

  it('an item dragged before or after another moves there, ticks kept', () => {
    const three = todo({ items: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B', doneAt: 5 }, { id: 'c', title: 'C' }] })
    const ids = (t: Todo) => t.items!.map((i) => i.id)
    expect(ids(withItemMoved(three, 'c', 'a', false, 10))).toEqual(['c', 'a', 'b'])
    expect(ids(withItemMoved(three, 'a', 'c', true, 10))).toEqual(['b', 'c', 'a'])
    expect(ids(withItemMoved(three, 'a', 'b', true, 10))).toEqual(['b', 'a', 'c'])
    const moved = withItemMoved(three, 'b', 'a', false, 10)
    expect(moved.items![0]).toEqual({ id: 'b', title: 'B', doneAt: 5 })
    expect(moved.updatedAt).toBe(10)
    // Where it already is, onto itself, or onto something gone: no change.
    expect(withItemMoved(three, 'a', 'b', false, 10)).toBe(three)
    expect(withItemMoved(three, 'a', 'a', true, 10)).toBe(three)
    expect(withItemMoved(three, 'a', 'gone', true, 10)).toBe(three)
  })

  it('an item added from the list goes on the end, not done, and reopens a done group', () => {
    const added = withItemAdded(group, '  Eggs   free range ', 'c', 40)
    expect(added.items).toEqual([...group.items!, { id: 'c', title: 'Eggs free range' }])
    expect(added.updatedAt).toBe(40)
    const allDone = withItemDone(withItemDone(group, 'a', true, 10), 'b', true, 20)
    expect(allDone.doneAt).toBe(20)
    const reopened = withItemAdded(allDone, 'Butter', 'd', 50)
    expect(reopened.doneAt).toBeUndefined()
    expect(groupProgress(reopened)).toEqual({ done: 2, count: 3 })
    expect(withItemAdded(group, '   ', 'e', 60)).toBe(group)
    expect(withItemAdded(todo({ items: [] }), 'First', 'f', 70).items).toEqual([{ id: 'f', title: 'First' }])
  })

  it('travels in a backup file', () => {
    const data = parseBackup({ contacts: [], todos: [group] })!
    expect(data.todos[0].items).toEqual(group.items)
  })
})

describe('one-line rows (2026-11-18)', () => {
  it('say the deadline in days after the ⏰', () => {
    expect(dueShort('2026-09-27', today)).toBe('Today')
    expect(dueShort('2026-09-28', today)).toBe('1 day')
    expect(dueShort('2026-11-04', today)).toBe('38 days')
    expect(dueShort('2026-09-26', today)).toBe('1 day late')
    expect(dueShort('2026-09-20', today)).toBe('7 days late')
  })

  it('find a to-do by the name of a tag it carries', () => {
    const x = toTodo({ id: 'a', title: 'Ring the bank', details: '', tagIds: ['t1'], createdAt: 1, updatedAt: 1 })!
    const tags = new Map([['t1', { name: 'Work' }]])
    expect(matchesTodo(x, 'work', tags)).toBe(true)
    expect(matchesTodo(x, 'bank work', tags)).toBe(true)
    expect(matchesTodo(x, 'golf', tags)).toBe(false)
    expect(matchesTodo(x, '', tags)).toBe(true)
  })
})

describe('snoozed until (2026-11-19)', () => {
  it('is asleep until its day, then back; a done one is never asleep', () => {
    expect(isSnoozed(todo({ snoozedUntil: '2026-09-28' }), today)).toBe(true)
    expect(isSnoozed(todo({ snoozedUntil: '2026-09-27' }), today)).toBe(false)
    expect(isSnoozed(todo({ snoozedUntil: '2026-09-01' }), today)).toBe(false)
    expect(isSnoozed(todo({ snoozedUntil: '2026-10-01', doneAt: 5 }), today)).toBe(false)
    expect(isSnoozed(todo(), today)).toBe(false)
  })

  it('offers tomorrow, next Monday and the same day next month', () => {
    // 2026-09-27 is a Sunday.
    expect(snoozeChoices(today).map((c) => c.until)).toEqual(['2026-09-28', '2026-09-28', '2026-10-27'])
    // From a Monday, next week is a week on; 31 January lands on February's last day.
    expect(snoozeChoices({ year: 2027, month: 1, day: 4 })[1].until).toBe('2027-01-11')
    expect(snoozeChoices({ year: 2027, month: 1, day: 31 })[2].until).toBe('2027-02-28')
    expect(snoozeChoices({ year: 2026, month: 12, day: 15 })[2].until).toBe('2027-01-15')
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toBe('2027-01-01')
  })

  it('the first to wake sorts first', () => {
    const a = todo({ id: 'a', snoozedUntil: '2026-10-05' })
    const b = todo({ id: 'b', snoozedUntil: '2026-09-30' })
    expect([a, b].sort(compareSnoozed).map((x) => x.id)).toEqual(['b', 'a'])
  })

  it('survives storage and a backup file; a bad date is dropped', () => {
    expect(toTodo({ id: 'x', title: 'X', snoozedUntil: '2026-10-01' })).toMatchObject({ snoozedUntil: '2026-10-01' })
    expect(toTodo({ id: 'x', title: 'X', snoozedUntil: '2026-02-30' })).not.toHaveProperty('snoozedUntil')
    const data = parseBackup({ contacts: [], todos: [{ id: 't1', title: 'T', snoozedUntil: '2026-10-01' }] })!
    expect(data.todos[0]).toMatchObject({ snoozedUntil: '2026-10-01' })
  })
})

describe('daily to-dos renew (2026-11-20)', () => {
  const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).getTime()
  const base = { id: 'd', title: 'Meds', details: '', tagIds: [], createdAt: 1, updatedAt: 5 }

  it('unticks a daily to-do ticked yesterday, keeping its updatedAt', () => {
    const todos = [{ ...base, daily: true, doneAt: at(2026, 11, 19) }]
    const out = renewDaily(todos, at(2026, 11, 20))
    expect(out[0].doneAt).toBeUndefined()
    expect(out[0].updatedAt).toBe(5)
  })

  it('leaves one ticked today, and ordinary to-dos, alone (same array back)', () => {
    const todos = [
      { ...base, daily: true, doneAt: at(2026, 11, 20, 7) },
      { ...base, id: 'o', doneAt: at(2026, 11, 1) },
    ]
    expect(renewDaily(todos, at(2026, 11, 20, 23))).toBe(todos)
  })

  it("unticks yesterday's items of a daily group, not today's", () => {
    const todos = [
      {
        ...base,
        daily: true,
        items: [
          { id: 'a', title: 'Walk', doneAt: at(2026, 11, 19) },
          { id: 'b', title: 'Read', doneAt: at(2026, 11, 20, 6) },
        ],
      },
    ]
    const out = renewDaily(todos, at(2026, 11, 20, 12))
    expect(out[0].items?.map((i) => i.doneAt !== undefined)).toEqual([false, true])
  })

  it('reads and writes the daily flag', () => {
    expect(toTodo({ ...base, daily: true })?.daily).toBe(true)
    expect('daily' in toTodo({ ...base, daily: 'yes' })!).toBe(false)
  })

  it('puts the ones still to do first in the Daily drawer', () => {
    const a = { ...base, id: 'a', daily: true, doneAt: 10 }
    const b = { ...base, id: 'b', daily: true }
    expect([a, b].sort(compareDaily).map((x) => x.id)).toEqual(['b', 'a'])
  })
})

describe('Order by (2026-11-29)', () => {
  const tag = (id: string, name: string) => ({ id, name, colour: 'orange' }) as unknown as import('./types').Tag
  it('groups a to-do under each of its tags, in tag order, untagged last', () => {
    const a = todo({ id: 'a', title: 'A', tagIds: ['work'] })
    const b = todo({ id: 'b', title: 'B', tagIds: ['home', 'work'] })
    const c = todo({ id: 'c', title: 'C', tagIds: [] })
    const d = todo({ id: 'd', title: 'D', tagIds: ['list-only'] })
    const groups = groupTodosByTag([a, b, c, d], [tag('home', 'Home'), tag('work', 'Work'), tag('empty', 'Empty')])
    expect(groups.map((g) => [g.tag?.id ?? null, g.items.map((x) => x.id)])).toEqual([
      ['home', ['b']],
      ['work', ['a', 'b']],
      [null, ['c', 'd']],
    ])
  })
  it('sorts A to Z, numbers naturally, untitled last', () => {
    const xs = ['banana', '', 'Apple', 'item 10', 'item 2'].map((title, i) => todo({ id: String(i), title }))
    expect([...xs].sort(compareTodoName).map((x) => x.title)).toEqual(['Apple', 'banana', 'item 2', 'item 10', ''])
  })
})

describe('the urgent / important matrix (2026-12-09)', () => {
  it('puts each pair of marks in its box, neither in Later', () => {
    expect(quadrantOf({ urgent: true, important: true })).toBe('do')
    expect(quadrantOf({ important: true })).toBe('plan')
    expect(quadrantOf({ urgent: true })).toBe('delegate')
    expect(quadrantOf({})).toBe('later')
  })

  it('stores only the yeses', () => {
    expect(quadrantMarks('do')).toEqual({ urgent: true, important: true, sorted: true })
    expect(quadrantMarks('later')).toEqual({ sorted: true })
    const moved = withQuadrant(todo({ urgent: true, important: true }), 'plan', 9)
    expect(moved).toMatchObject({ important: true, updatedAt: 9 })
    expect(moved).not.toHaveProperty('urgent')
    const same = todo({ important: true })
    expect(withQuadrant(same, 'plan')).toBe(same)
  })

  it('groups the open ones keeping their order', () => {
    const xs = [todo({ id: 'a', urgent: true }), todo({ id: 'b' }), todo({ id: 'c', urgent: true }), todo({ id: 'd', important: true })]
    const g = groupByQuadrant(xs)
    expect(g.delegate.map((x) => x.id)).toEqual(['a', 'c'])
    expect(g.plan.map((x) => x.id)).toEqual(['d'])
    expect(g.unsorted.map((x) => x.id)).toEqual(['b'])
    expect(g.later).toEqual([])
    expect(g.do).toEqual([])
  })

  it('Uncategorised (2026-12-15): no marks and never placed; Later is placed with no marks', () => {
    expect(matrixBoxOf(todo({}))).toBe('unsorted')
    expect(matrixBoxOf(todo({ sorted: true }))).toBe('later')
    expect(matrixBoxOf(todo({ urgent: true }))).toBe('delegate')
    const later = withQuadrant(todo({}), 'later', 5)
    expect(later).toMatchObject({ sorted: true, updatedAt: 5 })
    const back = withQuadrant(todo({ urgent: true, important: true, sorted: true }), 'unsorted', 6)
    expect(back).not.toHaveProperty('urgent')
    expect(back).not.toHaveProperty('important')
    expect(back).not.toHaveProperty('sorted')
    expect(toTodo({ id: 'x', title: 'X', sorted: true })).toMatchObject({ sorted: true })
    expect(parseBackup({ contacts: [], todos: [{ id: 't', title: 'T', sorted: true }] })!.todos[0]).toMatchObject({ sorted: true })
  })

  it('reads the marks back strictly, and a backup file keeps them (and Renew daily)', () => {
    expect(toTodo({ id: 'x', title: 'X', urgent: true, important: 'yes' })).toMatchObject({ urgent: true })
    expect(toTodo({ id: 'x', title: 'X', important: 'yes' })).not.toHaveProperty('important')
    const data = parseBackup({ contacts: [], todos: [{ id: 't1', title: 'T', urgent: true, important: true, daily: true }] })!
    expect(data.todos[0]).toMatchObject({ urgent: true, important: true, daily: true })
  })
})

describe('dayBlock', () => {
  it('is today while an open one is due today', () => {
    expect(dayBlock([todo({ due: '2026-09-27' })], today, true)).toEqual({ day: '2026-09-27', tomorrow: false })
  })
  it('turns to tomorrow when nothing open is due today', () => {
    expect(dayBlock([], today, true)).toEqual({ day: '2026-09-28', tomorrow: true })
    expect(dayBlock([todo({ due: '2026-09-27', doneAt: 5 })], today, true).tomorrow).toBe(true)
    expect(dayBlock([todo({ due: '2026-09-26' })], today, true).tomorrow).toBe(true)
  })
  it('stays on today when Prepare for tomorrow is off', () => {
    expect(dayBlock([], today, false)).toEqual({ day: '2026-09-27', tomorrow: false })
  })
  it('leaves out daily, ongoing and snoozed ones', () => {
    const due = '2026-09-27'
    expect(dayBlock([todo({ due, daily: true }), todo({ due, ongoing: true }), todo({ due, snoozedUntil: '2026-10-01' })], today, true).tomorrow).toBe(true)
  })
})

describe('deadline boxes', () => {
  const at = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number)
    return { year, month, day }
  }
  const todo = (id: string, due?: string): Todo => ({ id, title: id, details: '', tagIds: [], createdAt: 1, updatedAt: 1, ...(due ? { due } : {}) })

  it('ends the week on Sunday and the month on its last day', () => {
    expect(periodLastDays(at('2026-12-15'))).toEqual({ day: '2026-12-15', week: '2026-12-20', month: '2026-12-31' })
    // A Sunday is its own week's end.
    expect(periodLastDays(at('2026-12-20')).week).toBe('2026-12-20')
    expect(periodLastDays(at('2028-02-10')).month).toBe('2028-02-29')
  })

  it('puts each deadline in one box', () => {
    const today = at('2026-12-15')
    expect(deadlineBoxOf('2026-12-14', today)).toBe('overdue')
    expect(deadlineBoxOf('2026-12-16', today)).toBe('week')
    expect(deadlineBoxOf('2026-12-20', today)).toBe('week')
    expect(deadlineBoxOf('2026-12-21', today)).toBe('month')
    expect(deadlineBoxOf('2026-12-31', today)).toBe('month')
    expect(deadlineBoxOf('2027-01-01', today)).toBe('later')
  })

  it('keeps a week that runs into next month in This week, across the year too', () => {
    const today = at('2026-12-29')
    expect(periodLastDays(today).week).toBe('2027-01-03')
    expect(deadlineBoxOf('2027-01-02', today)).toBe('week')
    expect(deadlineBoxOf('2027-01-04', today)).toBe('later')
  })

  it('on a Sunday has nothing left for This week', () => {
    const today = at('2026-12-20')
    expect(deadlineBoxOf('2026-12-21', today)).toBe('month')
    expect(deadlineBoxOf('2026-12-31', today)).toBe('month')
  })

  it('groups every to-do exactly once, soonest first or latest first', () => {
    const today = at('2026-12-30')
    const all = [todo('a', '2027-02-01'), todo('b', '2026-12-31'), todo('c'), todo('d', '2026-12-01'), todo('e', '2027-01-02'), todo('f', '2027-01-08')]
    const g = groupByDeadline(all, today)
    expect(Object.values(g).flat().map((x) => x.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(g.overdue.map((x) => x.id)).toEqual(['d'])
    expect(g.week.map((x) => x.id)).toEqual(['b', 'e'])
    expect(g.month.map((x) => x.id)).toEqual([])
    expect(g.later.map((x) => x.id)).toEqual(['f', 'a'])
    expect(g.none.map((x) => x.id)).toEqual(['c'])
    expect(groupByDeadline(all, today, true).later.map((x) => x.id)).toEqual(['a', 'f'])
  })
})
