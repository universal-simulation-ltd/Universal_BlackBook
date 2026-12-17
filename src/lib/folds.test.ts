import { beforeEach, describe, expect, it, vi } from 'vitest'
import { foldAllAction, withFolds } from './folds'

describe('Collapse all / Open all (2026-11-23)', () => {
  it('collapses while any group is open, opens once all are folded, hides with none', () => {
    expect(foldAllAction([], new Set(['a']))).toBeNull()
    expect(foldAllAction(['a', 'b'], new Set())).toBe('collapse')
    expect(foldAllAction(['a', 'b'], new Set(['a']))).toBe('collapse')
    expect(foldAllAction(['a', 'b'], new Set(['a', 'b', 'gone']))).toBe('open')
  })

  it('folds or opens just the groups asked for', () => {
    const set = new Set(['x'])
    expect([...withFolds(set, ['a', 'b'], true)].sort()).toEqual(['a', 'b', 'x'])
    expect([...withFolds(new Set(['a', 'b', 'x']), ['a', 'b'], false)]).toEqual(['x'])
    expect([...set]).toEqual(['x'])
  })
})

describe('the folds on this device', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.resetModules()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    })
  })

  it('are kept across a reload, and a garbled copy reads as none', async () => {
    const one = await import('./folds')
    one.setFolds(['a', 'b'], true)
    one.setFolds(['b'], false)
    vi.resetModules()
    const two = await import('./folds')
    expect(foldAllAction(['a'], new Set(JSON.parse(store.get('bb.todo.folded')!)))).toBe('open')
    // The module reads storage once, on first use.
    two.setFolds([], true)
    expect(JSON.parse(store.get('bb.todo.folded')!)).toEqual(['a'])
    store.set('bb.todo.folded', '{not json')
    vi.resetModules()
    const three = await import('./folds')
    three.setFolds(['c'], true)
    expect(JSON.parse(store.get('bb.todo.folded')!)).toEqual(['c'])
  })
})

describe('a long press sets the default (2026-11-30)', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.resetModules()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    })
  })

  it('starts every group of that kind that way, the ones turned by hand included, and Reset forgets it', async () => {
    const f = await import('./folds')
    // What a row reads, from what is stored.
    const shut = (id: string) => {
      const folded = new Set(JSON.parse(store.get('bb.todo.folded') ?? '[]'))
      const opened = new Set(JSON.parse(store.get('bb.todo.opened') ?? '[]'))
      const d = JSON.parse(store.get('bb.fold.defaults') ?? '{}')
      return folded.has(id) || (!opened.has(id) && Boolean(d[f.kindOf(id)]))
    }
    f.setFolds(['g1'], true)
    f.setFolds(['tag-group:t1'], true)
    expect(f.foldDefault('group')).toBe(false)
    f.setFoldDefault(['group'], true)
    expect(JSON.parse(store.get('bb.fold.defaults')!)).toEqual({ group: true })
    // A group never touched now starts shut; a tag group keeps its own state.
    expect(shut('new-group')).toBe(true)
    expect(shut('tag-group:t1')).toBe(true)
    expect(shut('tag-group:t2')).toBe(false)
    // Opened by hand, it stays open, until the default is set again.
    f.setFolds(['g1'], false)
    expect(shut('g1')).toBe(false)
    f.setFoldDefault(['group'], true)
    expect(shut('g1')).toBe(true)
    // Drawers: Done starts shut until a long press opens it by default.
    expect(f.foldDefault('done')).toBe(true)
    f.setFoldDefault(['done'], false)
    expect(f.foldDefault('done')).toBe(false)
    // Reset to defaults: every kind as it starts, and Daily as it starts too.
    store.set('blackbook:todo-daily-open', '0')
    f.clearFoldDefaults()
    expect(f.foldDefault('done')).toBe(true)
    expect(f.foldDefault('group')).toBe(false)
    expect(shut('new-group')).toBe(false)
    expect(store.has('blackbook:todo-daily-open')).toBe(false)
  })
})

describe('Routines folds open only with routines to do (2026-12-17)', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.resetModules()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    })
  })
  // What a row reads: turned by hand, else how its kind starts.
  const shut = (f: typeof import('./folds'), id: string) => {
    const folded = new Set(JSON.parse(store.get('bb.todo.folded') ?? '[]'))
    const opened = new Set(JSON.parse(store.get('bb.todo.opened') ?? '[]'))
    return folded.has(id) || (!opened.has(id) && f.foldDefault(f.kindOf(id)))
  }

  it('opens a block with routines to do, shuts an empty or all-done one, and ignores an old long-press default', async () => {
    store.set('bb.fold.defaults', JSON.stringify({ routine: true, routineDone: false }))
    const f = await import('./folds')
    expect(shut(f, f.routineFoldId('day', true))).toBe(false)
    expect(shut(f, f.routineFoldId('day', false))).toBe(true)
    expect(shut(f, f.ROUTINE_DONE_PREFIX + 'day')).toBe(true)
  })

  it('a block turned by hand goes back to its start once it gains or runs out of routines to do', async () => {
    const f = await import('./folds')
    f.setFolds([f.routineFoldId('week', true)], true)
    expect(shut(f, f.routineFoldId('week', true))).toBe(true)
    expect(shut(f, f.routineFoldId('week', false))).toBe(true)
    f.setFolds([f.routineFoldId('week', false)], false)
    expect(shut(f, f.routineFoldId('week', false))).toBe(false)
    expect(shut(f, f.routineFoldId('week', true))).toBe(true)
    expect(shut(f, f.routineFoldId('month', false))).toBe(true)
  })
})
