import { describe, expect, it } from 'vitest'
import { applyFormat, continueList, formatRuns, plainFormat, smallestChange, toggleTick, type FormatKind } from './format'

/** `[` and `]` mark the selection, `|` the caret. */
function at(s: string) {
  if (s.includes('|')) {
    const i = s.indexOf('|')
    return { value: s.replace('|', ''), start: i, end: i }
  }
  const a = s.indexOf('[')
  const b = s.indexOf(']') - 1
  return { value: s.replace('[', '').replace(']', ''), start: a, end: b }
}
function show(e: { value: string; start: number; end: number }) {
  if (e.start === e.end) return `${e.value.slice(0, e.start)}|${e.value.slice(e.start)}`
  return `${e.value.slice(0, e.start)}[${e.value.slice(e.start, e.end)}]${e.value.slice(e.end)}`
}
const run = (s: string, k: FormatKind) => {
  const x = at(s)
  return show(applyFormat(x.value, x.start, x.end, k))
}
const enter = (s: string) => {
  const x = at(s)
  const r = continueList(x.value, x.start, x.end)
  return r && show(r)
}

describe('bold and italic', () => {
  it('go round the selection, and come off again', () => {
    expect(run('a [big] one', 'bold')).toBe('a **[big]** one')
    expect(run('a **[big]** one', 'bold')).toBe('a [big] one')
    expect(run('a [**big**] one', 'bold')).toBe('a [big] one')
    expect(run('[one ]two', 'italic')).toBe('_[one]_ two')
  })
  it('take the word the caret is in', () => {
    expect(run('a bi|g one', 'bold')).toBe('a **bi|g** one')
    expect(run('a **bi|g** one', 'bold')).toBe('a bi|g one')
    expect(run('done|', 'bold')).toBe('**done**|')
  })
  it('open a pair to type in, step out of it, and take an empty one back', () => {
    expect(run('a |', 'bold')).toBe('a **|**')
    expect(run('a **|**', 'bold')).toBe('a |')
    expect(run('a **new|**', 'bold')).toBe('a **new**|')
  })
  it('mark each line of a longer selection, never its bullet', () => {
    expect(run('[• one\n\n• two]', 'bold')).toBe('• [**one**\n\n• **two**]')
    expect(run('• [**one**\n\n• **two**]', 'bold')).toBe('• [one\n\n• two]')
  })
})

describe('bullets, numbers, tick boxes and headings', () => {
  it('go on the caret’s line and keep the caret in its words', () => {
    expect(run('mi|lk', 'bullet')).toBe('• mi|lk')
    expect(run('• mi|lk', 'bullet')).toBe('mi|lk')
    expect(run('|', 'tick')).toBe('☐ |')
    expect(run('one\ntw|o', 'heading')).toBe('one\n# tw|o')
  })
  it('swap one kind for another', () => {
    expect(run('• mi|lk', 'tick')).toBe('☐ mi|lk')
    expect(run('- mi|lk', 'bullet')).toBe('mi|lk')
  })
  it('number every line selected, blanks aside, on from the line above', () => {
    expect(run('[a\n\nb]', 'number')).toBe('1. [a\n\n2. b]')
    expect(run('4. a\nb|', 'number')).toBe('4. a\n5. b|')
  })
})

describe('Return in a list', () => {
  it('starts the next line of it', () => {
    expect(enter('• milk|')).toBe('• milk\n• |')
    expect(enter('  2. milk|')).toBe('  2. milk\n  3. |')
    expect(enter('☑ milk|')).toBe('☑ milk\n☐ |')
    expect(enter('- mi|lk')).toBe('- mi\n- |lk')
  })
  it('ends it on an empty line, and leaves other lines alone', () => {
    expect(enter('• a\n• |')).toBe('• a\n|')
    expect(enter('milk|')).toBeNull()
    expect(enter('# Title|')).toBeNull()
    expect(enter('|• milk')).toBeNull()
  })
})

describe('reading it back', () => {
  it('hides the marks and says where each run starts', () => {
    const text = 'a **b _c_** d'
    const runs = formatRuns(text)
    expect(runs.map((r) => r.text)).toEqual(['a ', 'b ', 'c', ' d'])
    for (const r of runs) expect(text.slice(r.off, r.off + r.text.length)).toBe(r.text)
    expect(runs[2]).toMatchObject({ bold: true, italic: true })
  })
  it('leaves web addresses, snake_case, sums and loose marks alone', () => {
    for (const s of ['https://x.co/_a_/b_c', 'www.x.co/**a**', 'my_long_name', '2 ** 3 ** 4', '**open', 'a * b', '#tag', '5 _ 6 _', '____']) {
      expect(plainFormat(s)).toBe(s)
    }
  })
  it('makes tick boxes and strikes what is ticked', () => {
    const runs = formatRuns('☐ a\n☑ b')
    expect(runs.filter((r) => r.tick).map((r) => [r.off, r.tick])).toEqual([[0, 'off'], [4, 'on']])
    expect(runs.at(-1)).toMatchObject({ text: 'b', done: true })
    expect(toggleTick('☐ a\n☑ b', 4)).toBe('☐ a\n☐ b')
    expect(toggleTick('abc', 1)).toBe('abc')
  })
  it('keeps every character of plain text, blank lines and all', () => {
    const s = 'one\n\n  two\n- three\n\n'
    expect(formatRuns(s).map((r) => r.text).join('')).toBe(s)
    expect(plainFormat('# Title\n**b** and _i_')).toBe('Title\nb and i')
  })
})

it('finds the smallest change', () => {
  expect(smallestChange('a big one', 'a **big** one')).toEqual({ from: 2, to: 5, text: '**big**' })
  expect(smallestChange('same', 'same')).toEqual({ from: 4, to: 4, text: '' })
})
