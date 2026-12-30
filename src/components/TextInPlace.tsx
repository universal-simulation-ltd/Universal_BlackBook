/* eslint-disable react-refresh/only-export-components -- one hook and the pieces it drives */
import { growToFit, LinkifiedText, useTypingRoom } from '@unisim/sdk'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { applyFormat, continueList, FORMATS, formatRuns, smallestChange, toggleTick, type FormatKind, type FormatRun, type TextEdit } from '../lib/format'
import { usePhoneKit } from '../native/kit'
import { phoneScreens } from '../native/shell'
import { useEffectiveTheme } from '../stores/themeStore'
import { useT, type Key } from '../i18n'

/**
 * A long text read as text until it is tapped, then typed into where it
 * stands: a note's details, a person's notes, a to-do's and a place's. One
 * component for the four since 2026-12-30, when James asked for two things of
 * all of them: a tap starts typing WHERE it landed ("it automatically goes to
 * the bottom of their card. It should instead go into edit mode in the
 * position where you clicked it"), and formatting (lib/format.ts).
 *
 * Read with its links live, as a text box cannot hold a link.
 */

/** Where typing starts: an offset in the text, the tap's own point, or its end. */
type StartAt = number | { x: number; y: number } | 'end'

export interface TextInPlace {
  typing: boolean
  /** Start typing. No argument: at the end (a note just made, a key press). */
  start: (at?: StartAt) => void
  stop: () => void
  format: (kind: FormatKind) => void
  /** Is the formatting bar out? */
  formatting: boolean
  setFormatting: (on: boolean) => void
  value: string
  change: (value: string) => void
  areaRef: RefObject<HTMLTextAreaElement>
  readRef: RefObject<HTMLDivElement>
  /** The caret when the text box was last left, for a button that took its focus. */
  caret: { current: { start: number; end: number } | null }
}

function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p)
    if (overflowY === 'auto' || overflowY === 'scroll') return p
  }
  return null
}

/** The place in the source text under a point of the reading view. */
function offsetAt(root: HTMLElement, x: number, y: number, length: number): number {
  const box = root.getBoundingClientRect()
  if (y >= box.bottom) return length
  if (y <= box.top) return 0
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  let node: Node | null = null
  let at = 0
  const pos = doc.caretPositionFromPoint?.(x, y)
  if (pos) {
    node = pos.offsetNode
    at = pos.offset
  } else {
    const r = doc.caretRangeFromPoint?.(x, y)
    if (r) {
      node = r.startContainer
      at = r.startOffset
    }
  }
  if (!node || !root.contains(node)) return length
  const run = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('[data-off]')
  if (run && root.contains(run)) {
    const before = document.createRange()
    before.setStart(run, 0)
    before.setEnd(node, at)
    return Math.min(length, Number(run.dataset.off) + before.toString().length)
  }
  // Between two runs: the next one's start.
  const next = node instanceof Element ? node.childNodes[at] : null
  const el = next instanceof HTMLElement ? (next.matches('[data-off]') ? next : next.querySelector<HTMLElement>('[data-off]')) : null
  return el ? Number(el.dataset.off) : length
}

export function useTextInPlace({
  value,
  onChange,
  startTyping = false,
}: {
  value: string
  onChange: (value: string) => void
  startTyping?: boolean
}): TextInPlace {
  const [typing, setTyping] = useState(startTyping)
  const [formatting, setFormatting] = useState(false)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const readRef = useRef<HTMLDivElement>(null)
  const caret = useRef<{ start: number; end: number } | null>(null)
  // What the switch to the text box has to put right: the caret, and the
  // scroll, which the browser moves when the text goes and a small box comes.
  const pending = useRef<{ start: number; end: number; scroller: HTMLElement | null; top: number; tapped: boolean } | null>(null)

  const start = (at: StartAt = 'end') => {
    if (areaRef.current) return
    const read = readRef.current
    const scroller = scrollerOf(read)
    const n = typeof at === 'number' ? Math.min(at, value.length) : at === 'end' || !read ? value.length : offsetAt(read, at.x, at.y, value.length)
    pending.current = { start: n, end: n, scroller, top: scroller?.scrollTop ?? 0, tapped: at !== 'end' }
    setTyping(true)
  }

  useLayoutEffect(() => {
    if (areaRef.current) growToFit(areaRef.current)
  }, [value, typing])
  useLayoutEffect(() => {
    const el = areaRef.current
    if (!typing || !el) return
    const p = pending.current
    pending.current = null
    if (p?.scroller) p.scroller.scrollTop = p.top
    // `preventScroll`: a box taller than the screen is otherwise scrolled to
    // one of its ends. The line is kept above the keyboard by useTypingRoom.
    el.focus({ preventScroll: Boolean(p?.tapped) })
    const end = el.value.length
    el.setSelectionRange(p?.start ?? end, p?.end ?? end)
    caret.current = null
  }, [typing])
  useTypingRoom(areaRef, phoneScreens())

  const box = () => areaRef.current
  const format = (kind: FormatKind) => {
    if (!box()) {
      const last = caret.current
      flushSync(() => start(last ? last.start : 'end'))
      const opened = box()
      if (last && opened) opened.setSelectionRange(last.start, last.end)
    }
    const el = box()
    if (el) applyEdit(el, applyFormat(el.value, el.selectionStart, el.selectionEnd, kind), onChange)
  }

  return { typing, start, stop: () => setTyping(false), format, formatting, setFormatting, value, change: onChange, areaRef, readRef, caret }
}

/**
 * The text with its saving: half a second after typing stops, on leaving the
 * box and as the page goes. A new text from Fine-tune or a sync is taken,
 * never over words still waiting to be saved.
 */
export function useSavedText({ stored, save }: { stored: string; save: (text: string) => void }) {
  const [draft, setDraft] = useState(stored)
  const latest = useRef(draft)
  latest.current = draft
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const saveRef = useRef(save)
  saveRef.current = save
  const storedRef = useRef(stored)
  storedRef.current = stored
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = undefined
    const next = latest.current.trim()
    if (next !== storedRef.current.trim()) saveRef.current(next)
  }, [])
  // Our own save comes back trimmed: taking it would eat the space just typed.
  useEffect(() => {
    if (timer.current === undefined && stored.trim() !== latest.current.trim()) setDraft(stored)
  }, [stored])
  useEffect(() => () => {
    if (timer.current !== undefined) flush()
  }, [flush])
  const text = useTextInPlace({
    value: draft,
    onChange: (v) => {
      setDraft(v)
      latest.current = v
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, 500)
    },
  })
  return { text, flush }
}

/**
 * Put an edit into the text box as if it were typed, so Undo takes it back
 * (execCommand is the only way to; every engine the app runs on still has it).
 */
function applyEdit(el: HTMLTextAreaElement, edit: TextEdit, onChange: (value: string) => void) {
  el.focus({ preventScroll: true })
  if (edit.value !== el.value) {
    const change = smallestChange(el.value, edit.value)
    el.setSelectionRange(change.from, change.to)
    const typed = change.text ? document.execCommand('insertText', false, change.text) : document.execCommand('delete')
    if (!typed || el.value !== edit.value) {
      el.value = edit.value
      onChange(edit.value)
    }
  }
  el.setSelectionRange(edit.start, edit.end)
}

/** The text itself: read, or typed into. `text.start` from a tap on the page's empty room types too. */
export function TextInPlaceBox({
  text,
  id,
  name,
  placeholder,
  boxed = false,
  onLeave,
}: {
  text: TextInPlace
  id?: string
  /** Its accessible name, when no <label> points at `id`. */
  name?: string
  placeholder?: string
  /** Drawn as a box to fill in, with its placeholder: an entry just made. */
  boxed?: boolean
  /** The text box was left: save. */
  onLeave: () => void
}) {
  const t = useT()
  const kit = usePhoneKit()
  const { typing, value } = text
  if (typing) {
    const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget
      if (e.nativeEvent.isComposing) return
      const command = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey
      if (command && (e.key === 'b' || e.key === 'i')) {
        e.preventDefault()
        text.format(e.key === 'b' ? 'bold' : 'italic')
        return
      }
      if (e.key !== 'Enter' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return
      const next = continueList(el.value, el.selectionStart, el.selectionEnd)
      if (!next) return
      e.preventDefault()
      applyEdit(el, next, text.change)
    }
    return (
      <>
        {/* The website's bar, over the text and in view with it. The phone's
            takes the quick actions' place at the foot of the page. */}
        {!kit && text.formatting && <FormatBar text={text} />}
        <textarea
          id={id}
          ref={text.areaRef}
          aria-label={name}
          rows={3}
          value={value}
          placeholder={placeholder}
          onChange={(e) => text.change(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={(e) => {
            text.caret.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }
            onLeave()
            text.stop()
          }}
          className="-mx-2 block w-[calc(100%+1rem)] resize-none overflow-hidden rounded-lg border-0 bg-slate-900 px-2 py-1 text-base leading-7 text-slate-100 placeholder:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
        />
      </>
    )
  }
  return (
    <>
      {!kit && text.formatting && <FormatBar text={text} />}
      {/* A div and not a button: a button may not hold links. */}
      <div
        id={id}
        ref={text.readRef}
        role="textbox"
        aria-multiline="true"
        aria-readonly="false"
        aria-label={name}
        tabIndex={0}
        onClick={(e: MouseEvent) => {
          if ((e.target as HTMLElement).closest('a, button')) return
          text.start({ x: e.clientX, y: e.clientY })
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            text.start()
          }
        }}
        className={`-mx-2 cursor-text rounded-lg px-2 py-1 ${boxed ? 'min-h-[4.5rem] border border-slate-700 bg-slate-900' : 'hover:bg-slate-900/60'} focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60`}
      >
        {value.trim() ? (
          <FormattedText
            text={value}
            onTick={(off) => {
              text.change(toggleTick(value, off))
            }}
          />
        ) : (
          <p className="text-base leading-7 text-slate-500">{(boxed && placeholder) || t('view.nothing_yet')}</p>
        )}
      </div>
    </>
  )
}

/**
 * The text with its formatting drawn. The line height and the characters a
 * line holds stay the text box's own, so nothing moves under the finger when a
 * tap turns one into the other. `onTick` left out: the tick boxes only show.
 */
export function FormattedText({ text, onTick, className = 'text-base leading-7 text-slate-200' }: { text: string; onTick?: (off: number) => void; className?: string }) {
  const runs = useMemo(() => formatRuns(text), [text])
  return (
    <p className={`whitespace-pre-wrap break-words ${className}`}>
      {runs.map((r, i) =>
        r.tick ? (
          <TickMark key={i} run={r} label={lineAfter(runs, i)} onTick={onTick} />
        ) : (
          <span key={i} data-off={r.off} className={runClass(r)}>
            {/[./@]/.test(r.text) ? <Linked text={r.text} /> : r.text}
          </span>
        ),
      )}
    </p>
  )
}

function runClass(r: FormatRun): string | undefined {
  const out = [r.bold && 'font-semibold text-slate-100', r.italic && 'italic', r.heading && 'text-lg', r.done && 'text-slate-500 line-through decoration-slate-500'].filter(Boolean)
  return out.length ? out.join(' ') : undefined
}

/** The words of a tick box's line: its accessible name. */
function lineAfter(runs: FormatRun[], at: number): string {
  let out = ''
  for (let i = at + 1; i < runs.length && runs[i].text !== '\n'; i++) out += runs[i].text
  return out.trim()
}

function TickMark({ run, label, onTick }: { run: FormatRun; label: string; onTick?: (off: number) => void }) {
  const on = run.tick === 'on'
  // U+FE0E asks for the plain character: iOS draws ☑ as an emoji otherwise.
  const mark = `${run.text}︎`
  const look = on ? 'text-orange-400' : 'text-slate-400'
  if (!onTick) {
    return (
      <span data-off={run.off} className={look}>
        {mark}
      </span>
    )
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      data-off={run.off}
      onClick={() => onTick(run.off)}
      // Room for a finger round the character, without moving the words.
      className={`relative cursor-pointer rounded before:absolute before:-inset-x-2.5 before:-inset-y-1.5 before:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${look}`}
    >
      {mark}
    </button>
  )
}

export function Linked({ text }: { text: string }) {
  const theme = useEffectiveTheme()
  const kit = usePhoneKit()
  const linkClassName =
    'break-all text-orange-300 underline underline-offset-4 hover:text-orange-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'
  if (kit) return <kit.Linkified text={text} linkClassName={linkClassName} />
  return <LinkifiedText text={text} theme={theme} linkClassName={linkClassName} />
}

const FORMAT_LABEL: Record<FormatKind, Key> = {
  bold: 'fmt.bold',
  italic: 'fmt.italic',
  heading: 'fmt.heading',
  bullet: 'fmt.bullet',
  number: 'fmt.number',
  tick: 'fmt.tick',
}

const FORMAT_ICON: Record<FormatKind, ReactNode> = {
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" strokeWidth={2.4} />,
  italic: <path d="M10 5h7M7 19h7M14 5l-4 14" />,
  heading: <path d="M6 5v14M18 5v14M6 12h12" />,
  bullet: (
    <>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="M5 6h.01M5 12h.01M5 18h.01" strokeWidth={3.4} />
    </>
  ),
  number: <path d="M11 6h9M11 12h9M11 18h9M4 5l1.5-1v5M4 15.2c.4-1.4 3-1.3 3 .3 0 1-1.6 1.9-3 3.5h3.2" />,
  tick: <path d="M20 12v6.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4H15M8 11.5l3.5 3.5L20.5 6" />,
}

/**
 * Bold, Italic, Heading, Bullets, Numbers, Tick boxes (James, 2026-12-30),
 * from the 🔤 quick action. On the phone it stands where the quick actions
 * were, on top of the keyboard, until ✕ puts them back; on the website it is
 * over the text. A press never takes the caret from the text.
 */
export function FormatBar({ text, footer = false }: { text: TextInPlace; footer?: boolean }) {
  const t = useT()
  const cell = `flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${footer ? 'h-12 min-w-0' : 'h-9 w-10'}`
  const icon = (d: ReactNode) => (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {d}
    </svg>
  )
  return (
    <div
      role="toolbar"
      aria-label={t('fmt.title')}
      data-swipe-x
      onMouseDown={(e) => e.preventDefault()}
      className={footer ? 'grid grid-cols-7' : 'sticky top-0 z-10 mb-2 flex w-fit max-w-full flex-wrap gap-0.5 rounded-xl border border-slate-800 bg-slate-900 p-1'}
    >
      {FORMATS.map((k) => (
        <button key={k} type="button" className={cell} aria-label={t(FORMAT_LABEL[k])} title={t(FORMAT_LABEL[k])} onClick={() => text.format(k)}>
          {icon(FORMAT_ICON[k])}
        </button>
      ))}
      <button type="button" className={`${cell} text-slate-500`} aria-label={t('fmt.close')} title={t('fmt.close')} onClick={() => text.setFormatting(false)}>
        {icon(<path d="M6 6l12 12M18 6L6 18" />)}
      </button>
    </div>
  )
}

/** The 🔤 quick action, the same on every row that has it. */
export function useFormatButton(text: TextInPlace) {
  const t = useT()
  return {
    label: t('fmt.title'),
    emoji: '\u{1F524}',
    pressed: text.formatting,
    keepFocus: true,
    onClick: () => {
      if (text.formatting) return text.setFormatting(false)
      const last = text.caret.current
      flushSync(() => {
        text.setFormatting(true)
        if (!text.typing) text.start(last ? last.start : 'end')
      })
    },
  }
}
