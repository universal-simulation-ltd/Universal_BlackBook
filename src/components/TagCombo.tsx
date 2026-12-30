import { Fragment, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { fold } from '../lib/filter'
import { fieldInput, fieldWrap } from './ui'
import { noteRecentTag, quickTags, readRecentTags } from '../lib/recentTags'

/**
 * Tags, collapsed (James, 2026-10-23): wherever tags are chosen, the chosen
 * ones as chips, then a box to find the rest. Typing lists the tags that
 * match — and "Add new tag “x”" when none matches exactly and the caller can
 * make one — and the chevron beside the box opens the whole list, shut until
 * asked for. A book with forty tags no longer puts forty chips on the form.
 *
 * The suggestions are inline under the box, not a popup: on the phone every
 * popup is a page or a sheet, and a list that pushes the form down is neither.
 * On the website the box is a combobox: ↓/↑ move through the suggestions,
 * Enter takes one (or makes the tag when nothing matches), Escape clears.
 *
 * What a chip looks like and what a tap on it does are the caller's (`chip`):
 * the contact form toggles, the Filters panel cycles show / hide / off.
 */
export interface ComboOption {
  id: string
  name: string
}

export function TagCombo<T extends ComboOption>({
  options,
  isOn,
  chip,
  suggestion,
  onPick,
  onCreate,
  placeholder,
  createLabel,
  noneYet,
  fullLabel,
  extraFull,
  belowInput,
  open = false,
  lead,
  restLabel,
}: {
  /** Every tag that can be chosen here, in the order the full list shows them. */
  options: T[]
  /** Is this one chosen (shown above the box, left out of the suggestions)? */
  isOn: (id: string) => boolean
  /** One tag as a chip: above the box when chosen, and in the full list. */
  chip: (option: T) => ReactNode
  /** One tag as a suggestion under the box: not a control of its own. */
  suggestion: (option: T) => ReactNode
  /** A suggestion was taken. */
  onPick: (id: string) => void
  /** Make a tag with this name and choose it. Left out, nothing is created here. */
  onCreate?: (name: string) => void | Promise<void>
  placeholder: string
  /** "Add new tag “{name}”" — `{name}` is filled in. */
  createLabel?: string
  /** Said when there is nothing to choose and nothing can be made. */
  noneYet?: ReactNode
  /** The chevron's name, for screen readers: "Show all tags". */
  fullLabel: string
  /** Shown at the end of the full list (the Filters panel's "Untagged"). */
  extraFull?: ReactNode
  /** Under the box while something is typed (the new tag's colour). */
  belowInput?: (draft: string, willCreate: boolean) => ReactNode
  /**
   * The whole list always shown, with no chevron and no separate row of
   * chosen chips (they are lit in the list): the 🏷️ Tags page, where the
   * tags are the only thing on it (James, 2026-11-05: "it might as well be
   * open and fill up to the page").
   */
  open?: boolean
  /**
   * A group always on show above the box, lit in place when chosen (To-do's
   * Work, Personal and the tags its to-dos carry, James 2026-11-18); the full
   * list under the chevron is the rest, under `restLabel`.
   */
  lead?: { label: string; options: T[] }
  restLabel?: string
}) {
  const [draft, setDraft] = useState('')
  const [fullToggle, setFull] = useState(false)
  const full = open || fullToggle
  const [active, setActive] = useState(0)
  // Focused with nothing typed: a few recent tags to tap (RECENT_KEY).
  const [focused, setFocused] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  // Enter in an empty box takes a quick tag only once ↓/↑ has picked one.
  const arrowed = useRef(false)
  const listId = useId()
  const fullId = useId()

  const text = draft.trim()
  const matches = useMemo(() => {
    if (!text) return focused && !open && !fullToggle ? quickTags(options, isOn, readRecentTags()) : []
    const q = fold(text)
    return options.filter((o) => !isOn(o.id) && fold(o.name).includes(q)).slice(0, 8)
  }, [options, isOn, text, focused, open, fullToggle])
  const exact = text !== '' && options.some((o) => fold(o.name) === fold(text))
  const willCreate = Boolean(onCreate) && text !== '' && !exact
  const items = matches.length + (willCreate ? 1 : 0)
  const current = Math.min(active, Math.max(0, items - 1))
  // An empty box's quick tags show no pick until ↓/↑ makes one.
  const lit = (i: number) => i === current && (text !== '' || arrowed.current)
  const leadIds = useMemo(() => new Set(lead?.options.map((o) => o.id) ?? []), [lead])
  const chosen = options.filter((o) => isOn(o.id) && !leadIds.has(o.id))
  const rest = lead ? options.filter((o) => !leadIds.has(o.id)) : options

  const take = async (index: number) => {
    if (index < matches.length) {
      noteRecentTag(matches[index].id)
      onPick(matches[index].id)
      setDraft('')
    } else if (willCreate && onCreate) {
      await onCreate(text)
      setDraft('')
    }
    setActive(0)
    arrowed.current = false
    input.current?.focus({ preventScroll: true })
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && items > 0) {
      e.preventDefault()
      // The first ↓ in an empty box lights the first quick tag.
      setActive(!text && !arrowed.current ? 0 : (current + 1) % items)
      arrowed.current = true
    } else if (e.key === 'ArrowUp' && items > 0) {
      e.preventDefault()
      arrowed.current = true
      setActive((current - 1 + items) % items)
    } else if (e.key === 'Enter') {
      // Inside the contact <form>: Enter must take the tag, never submit.
      e.preventDefault()
      if (items > 0 && (text || arrowed.current)) void take(current)
    } else if (e.key === 'Escape' && draft) {
      // Clear the box; a second Escape is the page's (closes the dialog).
      e.preventDefault()
      e.stopPropagation()
      setDraft('')
    }
  }

  const optionId = (i: number) => `${listId}-${i}`

  return (
    <div>
      {lead && lead.options.length > 0 && (
        <div className="mb-3" role="group" aria-label={lead.label}>
          <p className="mb-1.5 text-xs font-semibold text-slate-500">{lead.label}</p>
          <div className="u-chips" data-u-density="regular">{lead.options.map((o) => <Fragment key={o.id}>{chip(o)}</Fragment>)}</div>
        </div>
      )}
      {lead && restLabel && rest.length > 0 && <p className="mb-1.5 text-xs font-semibold text-slate-500">{restLabel}</p>}
      {!open && chosen.length > 0 && <div className="mb-2 u-chips" data-u-density="regular">{chosen.map((o) => <Fragment key={o.id}>{chip(o)}</Fragment>)}</div>}
      {options.length === 0 && !onCreate ? (
        noneYet && <p className="text-sm text-slate-500">{noneYet}</p>
      ) : (
        <>
          <div className="flex gap-2">
            <span className={fieldWrap}>
              <input
                ref={input}
                className={fieldInput}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value)
                  setActive(0)
                  arrowed.current = false
                }}
                onKeyDown={onKey}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={placeholder}
                aria-label={placeholder}
                role="combobox"
                aria-expanded={items > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={items > 0 && lit(current) ? optionId(current) : undefined}
                autoComplete="off"
                autoCapitalize="sentences"
                enterKeyHint="done"
              />
            </span>
            {rest.length > 0 && !open && (
              <button
                type="button"
                onClick={() => setFull((v) => !v)}
                aria-expanded={full}
                aria-controls={fullId}
                aria-label={fullLabel}
                title={fullLabel}
                className="inline-flex h-auto min-h-[40px] w-11 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                <svg viewBox="0 0 16 16" className={`h-4 w-4 transition-transform ${full ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>
          {items > 0 && (
            <ul id={listId} role="listbox" aria-label={placeholder} className="mt-1.5 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
              {matches.map((o, i) => (
                <li
                  key={o.id}
                  id={optionId(i)}
                  role="option"
                  aria-selected={lit(i)}
                  // mousedown, not click: the box keeps focus, so a keyboard
                  // user's next keystroke still goes into it.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void take(i)}
                  className={`flex min-h-[40px] cursor-pointer items-center px-2 py-1 ${lit(i) ? 'bg-slate-800' : ''}`}
                >
                  {suggestion(o)}
                </li>
              ))}
              {willCreate && (
                <li
                  id={optionId(matches.length)}
                  role="option"
                  aria-selected={current === matches.length}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void take(matches.length)}
                  className={`flex min-h-[40px] cursor-pointer items-center gap-2 px-3 py-2 text-sm text-orange-300 ${
                    current === matches.length ? 'bg-slate-800' : ''
                  }`}
                >
                  <span aria-hidden className="text-base leading-none">＋</span>
                  <span className="min-w-0 truncate">{(createLabel ?? '{name}').replace('{name}', text)}</span>
                </li>
              )}
            </ul>
          )}
          {text !== '' && belowInput?.(draft, willCreate)}
          {full && (
            <div id={fullId} className="mt-2.5 u-chips" data-u-density="regular">
              {rest.map((o) => (
                <Fragment key={o.id}>{chip(o)}</Fragment>
              ))}
              {extraFull}
            </div>
          )}
        </>
      )}
    </div>
  )
}
