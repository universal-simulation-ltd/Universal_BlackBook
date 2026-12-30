import { placeBinNearBar } from '@unisim/sdk'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { hiddenActions, moveSlot, type Slots } from '../lib/quickActions'
import { useT } from '../i18n'
import { usePhoneKit } from '../native/kit'
import { IconBin } from '../native/icons'

export interface QuickButton {
  label: string
  /** Its name in the "+" and "…" lists when the label is just "Add" (James,
   *  2026-12-19: "In the ... list, it should say location instead of add").
   *  Unset: the label. */
  listLabel?: string
  emoji: string
  /** Two glyphs (Copy and delete's 📋🗑️): drawn smaller to fit the place. */
  small?: boolean
  /** Nothing saved for it yet: a tap offers to add one. Drawn like any other
   *  (James, 2026-12-18: no greying); its label says "Add …" instead. */
  muted?: boolean
  /** A switch that is on (a pinned contact). */
  pressed?: boolean
  /** Works on the text being typed (Formatting): a press leaves the caret there. */
  keepFocus?: boolean
  onClick: () => void
}

/**
 * The row of emoji buttons on a note and on a contact (James,
 * 2026-10-27: "match up the quick actions style for contacts and notes, use
 * four buttons but only show the emojis"), in the order the person keeps
 * (lib/quickActions.ts). Three places, each a button or a "+", then a "…"
 * that runs any of the others once (2026-11-18). On the phone,
 * hold a button or a "+" and drag it to a new place: onto a "+" the two
 * swap, onto a button it slides in (James, 2026-10-27: "change position of the
 * + as well as opposed to a + hiding another action if dropped", "tap and
 * hold to drag a + also"). The bin that rises in the middle of the screen puts
 * a button back among the rest, leaving a "+" where it was. A tap on a "+"
 * picks one of the rest from a list. The website has it across the top; the
 * phone app pins it to the bottom of the screen, in thumb reach (James,
 * 2026-11-26), in the page's footer.
 */
export function QuickActions<K extends string>({
  buttons,
  all,
  order,
  onChange,
  label,
  status,
  footer = false,
  extra = [],
}: {
  buttons: Record<K, QuickButton>
  /** Every button this row can hold, in the order a "+" lists them. */
  all: readonly K[]
  order: Slots<K>
  onChange: (order: Slots<K>) => void
  /** The row's accessible name. */
  label: string
  status?: string | null
  /** In the phone page's footer, at the bottom of the screen: no room of its own under it. */
  footer?: boolean
  /** Jobs the "…" lists after the buttons but no place can hold (hide, delete). */
  extra?: { id: string; label: string; onClick: () => void }[]
}) {
  const t = useT()
  const kit = usePhoneKit()
  /** The place held (`at`, where it is now in `order`) and the row as it is being rearranged. */
  const [drag, setDrag] = useState<{ at: number; order: Slots<K>; bin?: boolean } | null>(null)
  // Just let go: the lift's click must not open a "+"'s list.
  const [settling, setSettling] = useState(false)
  const shown = drag?.order ?? order
  const heldIsButton = drag !== null && drag.order[drag.at] !== null
  const hidden = hiddenActions(all, order)

  const rowRef = useRef<HTMLDivElement>(null)
  const binRef = useRef<HTMLDivElement>(null)
  const hold = useRef<{ x0: number; y0: number; active: boolean; timer: ReturnType<typeof setTimeout> } | null>(null)
  const dragRef = useRef(drag)
  dragRef.current = drag
  const orderRef = useRef(order)
  orderRef.current = order
  const changeRef = useRef(onChange)
  changeRef.current = onChange

  // The bin sits beside this row, not mid-screen (owner rule 2026-12-14).
  const binUp = heldIsButton && Boolean(kit)
  useLayoutEffect(() => {
    if (binUp) placeBinNearBar(binRef.current, rowRef.current)
  }, [binUp])

  const startHold = (at: number) => (e: React.TouchEvent) => {
    if (!kit || e.touches.length !== 1) return
    const t0 = e.touches[0]
    const h = {
      x0: t0.clientX,
      y0: t0.clientY,
      active: false,
      timer: setTimeout(() => {
        h.active = true
        navigator.vibrate?.(12)
        setDrag({ at, order: orderRef.current })
      }, 450),
    }
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = h
  }

  useEffect(() => {
    const within = (r: DOMRect | undefined, x: number, y: number, pad: number) =>
      Boolean(r && x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad)
    const move = (e: TouchEvent) => {
      const h = hold.current
      if (!h) return
      const t0 = e.touches[0]
      if (!h.active) {
        if (t0 && Math.hypot(t0.clientX - h.x0, t0.clientY - h.y0) > 10) {
          clearTimeout(h.timer)
          hold.current = null
        }
        return
      }
      e.preventDefault()
      const d = dragRef.current
      if (!d || !t0) return
      // Back among the rest: a button dropped on the bin (a "+" has no bin).
      const overBin = d.order[d.at] !== null && within(binRef.current?.getBoundingClientRect(), t0.clientX, t0.clientY, 18)
      if (overBin !== Boolean(d.bin)) {
        navigator.vibrate?.(8)
        setDrag({ ...d, bin: overBin })
      }
      if (overBin) return
      const slots = [...(rowRef.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])]
      const at = slots.findIndex((el) => {
        const r = el.getBoundingClientRect()
        return t0.clientX >= r.left && t0.clientX <= r.right
      })
      if (at < 0) return
      if (at === d.at) return
      const next = moveSlot(d.order, d.at, at)
      setDrag({ ...d, at, order: next })
    }
    const end = () => {
      const h = hold.current
      hold.current = null
      if (!h) return
      clearTimeout(h.timer)
      if (!h.active) return
      // The lift is not a tap: the click it ends with must not press the button.
      const swallow = (ev: Event) => {
        if (!rowRef.current?.contains(ev.target as Node)) return
        ev.preventDefault()
        ev.stopPropagation()
      }
      document.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 600)
      const d = dragRef.current
      setDrag(null)
      setSettling(true)
      setTimeout(() => setSettling(false), 500)
      if (!d) return
      if (d.bin) changeRef.current(d.order.map((k, i) => (i === d.at ? null : k)))
      else if (d.order.join() !== orderRef.current.join()) changeRef.current(d.order)
    }
    document.addEventListener('touchmove', move, { passive: false, capture: true })
    document.addEventListener('touchend', end, true)
    document.addEventListener('touchcancel', end, true)
    return () => {
      document.removeEventListener('touchmove', move, { capture: true })
      document.removeEventListener('touchend', end, true)
      document.removeEventListener('touchcancel', end, true)
    }
  }, [])

  // In the phone page's footer the buttons are the tab bar's height (48px,
  // native.css ▸ .bb-tab), so opening a to-do, note, place or person keeps
  // the bottom bar the same size (James, 2026-12-09). On a page body, 56px.
  const box = `flex ${footer ? 'min-h-[48px]' : 'min-h-[56px]'} items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 leading-none transition-colors hover:border-slate-700 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`
  const plus = `${box} relative border-dashed text-[26px] text-slate-500`
  // The phone's footer draws each place as a tab of the tab bar (James,
  // 2026-12-09: "try icon and label and make the quick actions more in keeping
  // with navigation tab designs"): native.css ▸ .bb-tab, the emoji as its
  // icon and the name under it, no box. A switch that is on is lit as the
  // current tab is, and a held one lifts as a held tab does.
  const tab = (held: boolean, extra = '') => `bb-tab bb-qa ${held ? 'lifted' : ''} ${extra}`

  return (
    <>
      {/* data-swipe-x: a drag that starts here is a button being moved, so
          the page's own pull down (the SDK's phone kit) leaves it alone —
          without it the whole page slid down after the finger. */}
      <div ref={rowRef} className={footer ? 'grid grid-cols-5' : 'mb-5 grid grid-cols-5 gap-2'} role="group" aria-label={label} data-swipe-x>
        {shown.map((key, i) => {
          if (key === null) {
            const held = drag?.at === i
            // Keyed by which "+" it is, not by place: a held "+" is moved, never
            // remounted, or the finger's touch would be lost with the old node.
            const nth = shown.slice(0, i).filter((k) => k === null).length
            // A real <select> over the "+": the phone's own list to pick from.
            // Shut while anything is held, and for a moment after.
            const picking = hidden.length > 0 && !drag && !settling
            return (
              <label
                key={`plus-${nth}`}
                data-slot
                onTouchStart={startHold(i)}
                onContextMenu={(e) => kit && e.preventDefault()}
                style={{ WebkitTouchCallout: 'none' }}
                className={
                  footer
                    ? tab(held, picking ? 'cursor-pointer' : '')
                    : `${plus} select-none ${picking ? 'cursor-pointer' : ''} ${held ? 'scale-110 border-orange-500 shadow-lg' : ''}`
                }
              >
                {footer ? (
                  <>
                    <PlusIcon />
                    {/* "Replace", not "Add" (James, 2026-12-19): picking one here
                        puts it in this place. */}
                    <span aria-hidden>{t('qa.replace_short')}</span>
                  </>
                ) : (
                  <span aria-hidden>+</span>
                )}
                {hidden.length > 0 && (
                  <select
                    aria-label={t('qa.add')}
                    value=""
                    disabled={!picking}
                    onChange={(e) => {
                      const pick = e.target.value as K
                      if (pick) onChange(order.map((k, at) => (at === i ? pick : k)))
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  >
                    <option value="" disabled>
                      {t('qa.add')}
                    </option>
                    {hidden.map((k) => (
                      <option key={k} value={k}>
                        {buttons[k].listLabel ?? buttons[k].label}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            )
          }
          const b = buttons[key]
          return (
            <button
              key={key}
              type="button"
              data-slot
              data-qa={key}
              aria-label={b.label}
              aria-pressed={b.pressed}
              title={b.label}
              onMouseDown={b.keepFocus ? (e) => e.preventDefault() : undefined}
              onClick={b.onClick}
              onTouchStart={startHold(i)}
              onContextMenu={(e) => kit && e.preventDefault()}
              style={{ WebkitTouchCallout: 'none' }}
              className={
                footer
                  ? tab(drag?.at === i, '')
                  : `${box} select-none ${b.small ? 'text-[19px]' : 'text-[28px]'} ${
                      b.pressed ? 'border-orange-500/70' : ''
                    } ${drag?.at === i ? 'scale-110 border-orange-500 shadow-lg' : ''}`
              }
            >
              {footer ? (
                <>
                  <span aria-hidden className={`bb-qa-icon ${b.small ? 'small' : ''}`}>
                    {b.emoji}
                  </span>
                  <span aria-hidden className="bb-qa-label">
                    {b.label}
                  </span>
                </>
              ) : (
                <span aria-hidden>{b.emoji}</span>
              )}
            </button>
          )
        })}
        {/* The fourth place is always "…" (James, 2026-11-18): any of the
            rest, once, without putting it in the row. A real <select> laid
            over it, as on a "+", so the phone's own list opens. Not a slot:
            it never moves, and nothing drops on it. */}
        {hidden.length + extra.length > 0 && (
          <label
            data-qa="more"
            title={t('qa.more')}
            className={
              footer
                ? tab(false, drag || settling ? '' : 'cursor-pointer')
                : `${box} relative select-none text-[26px] font-semibold text-slate-400 ${drag || settling ? '' : 'cursor-pointer'}`
            }
          >
            {footer ? (
              <>
                <MoreIcon />
                <span aria-hidden>{t('qa.more_short')}</span>
              </>
            ) : (
              // ⋯, the ellipsis on the middle of the line, sits centred where … sat low.
              <span aria-hidden>⋯</span>
            )}
            <select
              aria-label={t('qa.more')}
              value=""
              disabled={Boolean(drag) || settling}
              onChange={(e) => {
                const pick = e.target.value
                e.target.value = ''
                // Shut the phone's own list before what was picked opens, so a
                // drawer (Tags) rises alone and closing it leaves nothing
                // behind (James, 2026-12-10: "the menu for more actions should
                // already be closed"). Run straight away, not after a tick: a
                // photo picker needs the tap that chose it.
                e.target.blur()
                const other = extra.find((x) => `extra:${x.id}` === pick)
                if (other) other.onClick()
                else if (pick) buttons[pick as K].onClick()
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            >
              <option value="" disabled>
                {t('qa.more')}
              </option>
              {hidden.map((k) => (
                <option key={k} value={k}>
                  {buttons[k].listLabel ?? buttons[k].label}
                </option>
              ))}
              {extra.map((x) => (
                <option key={x.id} value={`extra:${x.id}`}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="sr-only" role="status" aria-live="polite">
          {status ?? ''}
        </span>
      </div>
      {/* On the page itself, not in the row: a footer with a filter or a
          transform would otherwise place this fixed bin inside itself. */}
      {heldIsButton &&
        kit &&
        createPortal(
          // Over every phone layer (pages stack from z-index 60, layers.tsx).
          <div ref={binRef} className={`bb-tabbin${drag.bin ? ' hot' : ''}`} style={{ zIndex: 5000 }} aria-hidden>
            <IconBin />
            <span>{kit.t(drag.bin ? 'tab_bin_drop' : 'tab_bin_hint')}</span>
          </div>,
          document.body,
        )}
    </>
  )
}

/** The footer's "+", a line icon the tab bar's size (native/icons.tsx). */
function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/** The footer's "…", three dots the tab bar's size. */
function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
      <circle cx="5" cy="12" r="1.9" />
      <circle cx="12" cy="12" r="1.9" />
      <circle cx="19" cy="12" r="1.9" />
    </svg>
  )
}
