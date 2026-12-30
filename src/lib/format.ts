// Formatting in a note, a person's notes, a to-do's details and a place's
// (James, 2026-12-30: "a quick action for formatting for notes … adding bullet
// points, bold, tick boxes etc").
//
// The text stays plain text, so it syncs, searches, merges, exports and moves
// between tabs exactly as it did, and an older build shows it readably. A
// bullet, a number and a tick box are the characters themselves at the start
// of a line ("• ", "1. ", "☐ ", "☑ " — the to-dos' own marks when one is moved
// to a note); bold, italic and a heading are marks round the words
// (**bold**, _italic_, "# Heading") that the reading view hides.

export type FormatKind = 'bold' | 'italic' | 'heading' | 'bullet' | 'number' | 'tick'
export const FORMATS: readonly FormatKind[] = ['bold', 'italic', 'heading', 'bullet', 'number', 'tick']

/** A text box's text and selection after an edit. */
export interface TextEdit {
  value: string
  start: number
  end: number
}

type LineKind = 'heading' | 'bullet' | 'number' | 'tick' | null

interface LinePrefix {
  indent: string
  kind: LineKind
  /** The mark and its space, after the indent. */
  mark: string
  /** A tick box that is ticked. */
  on?: boolean
}

const PREFIX = /^([ \t]*)(?:([•☐☑*-]) |(\d{1,4}[.)]) |(#) )/

function prefixOf(line: string): LinePrefix {
  const m = PREFIX.exec(line)
  if (!m) return { indent: /^[ \t]*/.exec(line)![0], kind: null, mark: '' }
  const [all, indent, box, number] = m
  const mark = all.slice(indent.length)
  if (number) return { indent, kind: 'number', mark }
  if (box === '☐' || box === '☑') return { indent, kind: 'tick', mark, on: box === '☑' }
  if (box) return { indent, kind: 'bullet', mark }
  return { indent, kind: 'heading', mark }
}

// ── Reading ──────────────────────────────────────────────────────────────────

/** A run of text to draw one way. `off` is where it starts in the source. */
export interface FormatRun {
  text: string
  off: number
  bold?: boolean
  italic?: boolean
  heading?: boolean
  /** The text of a line whose tick box is ticked. */
  done?: boolean
  /** This run IS a tick box: tap it to tick. */
  tick?: 'on' | 'off'
}

/** Where a word that only looks marked is left alone: a web address. */
const URLISH = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S+/gi

/** Bold and italic in one line's words. */
function inline(text: string, off: number, style: Omit<FormatRun, 'text' | 'off'>, out: FormatRun[]) {
  const urls = [...text.matchAll(URLISH)].map((m) => [m.index!, m.index! + m[0].length] as const)
  const inUrl = (at: number) => urls.some(([a, b]) => at > a && at < b)
  let from = 0
  const push = (to: number) => {
    if (to > from) out.push({ text: text.slice(from, to), off: off + from, ...style })
  }
  for (let i = 0; i < text.length; i++) {
    if (inUrl(i)) continue
    const mark = !style.bold && text.startsWith('**', i) ? '**' : !style.italic && text[i] === '_' ? '_' : null
    if (!mark) continue
    // An underscore opens only at the start of a word, so snake_case is a word.
    if (mark === '_' && i > 0 && !/[\s([{"'“‘*]/.test(text[i - 1])) continue
    const open = i + mark.length
    if (open >= text.length || /\s/.test(text[open]) || text[open] === mark[0]) continue
    let close = -1
    for (let j = text.indexOf(mark, open + 1); j >= 0; j = text.indexOf(mark, j + 1)) {
      if (/\s/.test(text[j - 1]) || inUrl(j)) continue
      if (mark === '_' && /[\p{L}\p{N}_]/u.test(text[j + 1] ?? '')) continue
      close = j
      break
    }
    if (close < 0) continue
    push(i)
    inline(text.slice(open, close), off + open, { ...style, ...(mark === '**' ? { bold: true } : { italic: true }) }, out)
    from = close + mark.length
    i = from - 1
  }
  push(text.length)
}

/** The text as runs to draw, its marks left out. Line breaks stay in the runs. */
export function formatRuns(text: string): FormatRun[] {
  const out: FormatRun[] = []
  let off = 0
  const lines = text.split('\n')
  lines.forEach((line, i) => {
    const p = prefixOf(line)
    const body = p.indent.length + p.mark.length
    if (p.kind === 'heading') {
      if (p.indent) out.push({ text: p.indent, off })
      inline(line.slice(body), off + body, { heading: true, bold: true }, out)
    } else if (p.kind === 'tick') {
      if (p.indent) out.push({ text: p.indent, off })
      out.push({ text: p.on ? '☑' : '☐', off: off + p.indent.length, tick: p.on ? 'on' : 'off' })
      out.push({ text: ' ', off: off + p.indent.length + 1 })
      inline(line.slice(body), off + body, p.on ? { done: true } : {}, out)
    } else {
      if (body) out.push({ text: line.slice(0, body), off })
      inline(line.slice(body), off + body, {}, out)
    }
    off += line.length
    if (i < lines.length - 1) out.push({ text: '\n', off })
    off += 1
  })
  return out
}

/** The words without the bold, italic and heading marks: a card's line, Copy, Share. */
export function plainFormat(text: string): string {
  if (!/[*_#]/.test(text)) return text
  return formatRuns(text).map((r) => r.text).join('')
}

/** Tick or untick the tick box at `off` (a run's own `off`). */
export function toggleTick(text: string, off: number): string {
  const c = text[off]
  if (c !== '☐' && c !== '☑') return text
  return text.slice(0, off) + (c === '☐' ? '☑' : '☐') + text.slice(off + 1)
}

// ── Typing ───────────────────────────────────────────────────────────────────

const WORD = /[\p{L}\p{N}'’-]/u

/** Bold or italic round the selection, or the word the caret is in; again takes it off. */
function wrap(value: string, start: number, end: number, mark: string): TextEdit {
  const n = mark.length
  if (start === end) {
    // In an empty pair: take it back. At the end of the marked words: step out.
    if (value.slice(start - n, start) === mark && value.slice(start, start + n) === mark) {
      return { value: value.slice(0, start - n) + value.slice(start + n), start: start - n, end: start - n }
    }
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const opens = value.slice(lineStart, start).split(mark).length - 1
    if (opens % 2 === 1 && value.startsWith(mark, start)) return { value, start: start + n, end: start + n }
    let a = start
    let b = end
    while (a > 0 && WORD.test(value[a - 1])) a--
    while (b < value.length && WORD.test(value[b])) b++
    if (a === b) return { value: value.slice(0, start) + mark + mark + value.slice(start), start: start + n, end: start + n }
    if (value.slice(a - n, a) === mark && value.startsWith(mark, b)) {
      return { value: value.slice(0, a - n) + value.slice(a, b) + value.slice(b + n), start: start - n, end: start - n }
    }
    // A word finished: the caret goes on after it. In the middle of one: it stays put.
    const at = start === b ? b + 2 * n : start + n
    return { value: value.slice(0, a) + mark + value.slice(a, b) + mark + value.slice(b), start: at, end: at }
  }
  // Marks belong to a line, so a selection over several is marked line by line.
  const parts: { a: number; b: number }[] = []
  for (let at = start; at <= end; ) {
    const nl = value.indexOf('\n', at)
    const stop = nl < 0 || nl > end ? end : nl
    let a = at
    let b = stop
    const lineStart = value.lastIndexOf('\n', at - 1) + 1
    const p = prefixOf(value.slice(lineStart, stop))
    a = Math.max(a, Math.min(b, lineStart + p.indent.length + p.mark.length))
    while (a < b && /\s/.test(value[a])) a++
    while (b > a && /\s/.test(value[b - 1])) b--
    if (b > a) parts.push({ a, b })
    at = stop + 1
  }
  if (parts.length === 0) return { value, start, end }
  const inside = ({ a, b }: { a: number; b: number }) => b - a >= 2 * n + 1 && value.startsWith(mark, a) && value.slice(b - n, b) === mark
  const around = ({ a, b }: { a: number; b: number }) => value.slice(a - n, a) === mark && a >= n && value.startsWith(mark, b)
  const off = parts.every((x) => inside(x) || around(x))
  let out = value
  let first = 0
  let last = 0
  for (let i = parts.length - 1; i >= 0; i--) {
    const { a, b } = parts[i]
    if (off && inside(parts[i])) {
      out = out.slice(0, a) + out.slice(a + n, b - n) + out.slice(b)
      if (i === 0) first = a
      last += i === parts.length - 1 ? b - 2 * n : -2 * n
    } else if (off) {
      out = out.slice(0, a - n) + out.slice(a, b) + out.slice(b + n)
      if (i === 0) first = a - n
      last += i === parts.length - 1 ? b - n : -2 * n
    } else {
      out = out.slice(0, a) + mark + out.slice(a, b) + mark + out.slice(b)
      // Several lines: the selection takes the marks in, so again takes them off.
      const many = parts.length > 1
      if (i === 0) first = many ? a : a + n
      last += i === parts.length - 1 ? b + (many ? 2 * n : n) : 2 * n
    }
  }
  return { value: out, start: first, end: last }
}

/** A bullet, number, tick box or heading on every line selected; again takes it off. */
function prefixLines(value: string, start: number, end: number, kind: Exclude<LineKind, null>): TextEdit {
  const from = value.lastIndexOf('\n', start - 1) + 1
  const nl = value.indexOf('\n', end)
  const to = nl < 0 ? value.length : nl
  const lines = value.slice(from, to).split('\n')
  const many = lines.length > 1
  const counted = (line: string) => !many || line.trim() !== ''
  const off = lines.some(counted) && lines.filter(counted).every((l) => prefixOf(l).kind === kind)
  // A number carries on from the line above.
  let number = 1
  if (kind === 'number' && from > 0) {
    const above = prefixOf(value.slice(value.lastIndexOf('\n', from - 2) + 1, from - 1))
    if (above.kind === 'number') number = parseInt(above.mark, 10) + 1
  }
  let at = from
  let newStart = start
  let newEnd = end
  const next = lines.map((line) => {
    const p = prefixOf(line)
    const old = p.indent.length + p.mark.length
    let made = line
    if (counted(line)) {
      const mark = off ? '' : kind === 'bullet' ? '• ' : kind === 'tick' ? '☐ ' : kind === 'heading' ? '# ' : `${number++}. `
      made = p.indent + mark + line.slice(old)
    }
    const grew = made.length - line.length
    const body = at + old
    // The caret keeps its place in the words, never inside the mark.
    const shift = (pos: number, was: number) => (pos > at + line.length ? was + grew : pos >= at ? Math.max(was + grew, was - pos + body + grew) : was)
    newStart = shift(start, newStart)
    newEnd = shift(end, newEnd)
    at += line.length + 1
    return made
  })
  return { value: value.slice(0, from) + next.join('\n') + value.slice(to), start: newStart, end: newEnd }
}

export function applyFormat(value: string, start: number, end: number, kind: FormatKind): TextEdit {
  if (kind === 'bold') return wrap(value, start, end, '**')
  if (kind === 'italic') return wrap(value, start, end, '_')
  return prefixLines(value, start, end, kind)
}

/**
 * Return on a bulleted, numbered or tick-box line starts the next one; on one
 * with nothing in it, ends the list. Null: an ordinary Return.
 */
export function continueList(value: string, start: number, end: number): TextEdit | null {
  const from = value.lastIndexOf('\n', start - 1) + 1
  const nl = value.indexOf('\n', start)
  const line = value.slice(from, nl < 0 ? value.length : nl)
  const p = prefixOf(line)
  const body = p.indent.length + p.mark.length
  if (!p.kind || p.kind === 'heading' || start < from + body) return null
  if (start === end && line.slice(body).trim() === '') {
    return { value: value.slice(0, from) + value.slice(from + line.length), start: from, end: from }
  }
  const mark = p.kind === 'tick' ? '☐ ' : p.kind === 'number' ? `${parseInt(p.mark, 10) + 1}${p.mark.trim().slice(-1)} ` : p.mark
  const put = `\n${p.indent}${mark}`
  const at = start + put.length
  return { value: value.slice(0, start) + put + value.slice(end), start: at, end: at }
}

/** The smallest replacement that turns `a` into `b`: from, to (in `a`) and the new text. */
export function smallestChange(a: string, b: string): { from: number; to: number; text: string } {
  let from = 0
  while (from < a.length && from < b.length && a[from] === b[from]) from++
  let tail = 0
  while (tail < a.length - from && tail < b.length - from && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  return { from, to: a.length - tail, text: b.slice(from, b.length - tail) }
}
