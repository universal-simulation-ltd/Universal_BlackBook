import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Pair, useScrollHint } from '@unisim/sdk'
import { usePhoneKit } from '../native/kit'
import type { useOrder } from './useOrder'
import { PickChip } from './SuiteChips'

/**
 * The "Order by" row (see useOrder): a tap orders the list, a double tap
 * makes that order the default, which carries a dot.
 *
 * On the phone it floats at the foot of the screen above the tab bar, in
 * thumb reach, while the list is at its top; it slides away as soon as the
 * list is scrolled down and comes back once it is scrolled all the way up
 * (James, 2026-12-10: "should the order by be at the bottom too and when
 * start to scroll down it disappears until you scroll all the way up again?
 * Easier to reach with hand"). native.css ▸ `.bb-orderbar`. The tabs give it
 * outside the pull-down search drawer there, so nothing traps the fixed bar.
 */
export function OrderPicker<T extends string>({
  label,
  options,
  state,
  after,
}: {
  label: string
  options: { id: T; label: string }[]
  state: ReturnType<typeof useOrder<T>>
  after?: (id: T) => ReactNode
}) {
  const { order, pick, dv } = state
  const kit = usePhoneKit()
  const atTop = useAtTop(Boolean(kit))
  // One line that swipes sideways when the orders run past the edge, as the
  // Notes chips do (James, 2026-12-10: "Order by should be same, one line you
  // can swipe"); the SDK's hint fades the edge with more beyond it.
  const hint = useScrollHint<HTMLDivElement>()
  const row = (
    <div
      ref={hint.ref}
      role="group"
      aria-label={label}
      data-swipe-x="row"
      className={`${kit ? '' : 'mb-3 '}-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 py-0.5 ${hint.className}`}
      style={hint.style}
    >
      <span className="shrink-0 whitespace-nowrap text-xs text-slate-500">{label}</span>
      {options.map((o) => {
        const chip = (
          <PickChip selected={order === o.id} {...dv.buttonProps(o.id, o.label)} onClick={() => pick(o.id)}>
            {o.label}
            {dv.isSet && dv.defaultView === o.id && <span aria-hidden className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-orange-400 align-middle" />}
          </PickChip>
        )
        const extra = order === o.id ? after?.(o.id) : null
        // The chosen order and its own chips (A–Z | Z–A, New | Old, the
        // matrix's rename) are one set (James, 2026-12-14: "putting the full
        // chip group together parent and children"): they touch and share
        // their slanted sides (index.css ▸ .bb-ordergroup).
        return extra ? (
          <span key={o.id} className="bb-ordergroup">
            {chip}
            {extra}
          </span>
        ) : (
          <Fragment key={o.id}>{chip}</Fragment>
        )
      })}
    </div>
  )
  if (!kit) return row
  return (
    <div className={`bb-orderbar${atTop ? '' : ' gone'}`} aria-hidden={!atTop || undefined}>
      {row}
    </div>
  )
}

/** The page is scrolled to its very top (or pulled past it). The phone's tabs scroll the window. */
function useAtTop(on: boolean) {
  const [atTop, setAtTop] = useState(true)
  useEffect(() => {
    if (!on) return
    const check = () => setAtTop(window.scrollY <= 4)
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => window.removeEventListener('scroll', check)
  }, [on])
  return atTop
}

/**
 * A small switch beside the chosen order for its direction (James,
 * 2026-12-10): A to Z / Z to A on To-do's Name, newest / oldest first on
 * Notes' Date. `top` / `bottom` are the two short marks stacked beside the
 * arrow, always in the same order; only the arrow turns (James, 2026-12-10:
 * "just change the arrow not the words"): down = top to bottom (newest first,
 * A to Z), `up` = the other way. The label says what it is now and what a tap
 * does.
 */
export function DirectionSwitch({ first, second, secondOn = false, label, onFlip }: { first: string; second: string; secondOn?: boolean; label: string; onFlip: () => void }) {
  // Two named answers the reader needs to see, so the suite's Pair
  // (BRANDING.md → Switches and ticks, 2026-12-12): "A–Z | Z–A",
  // "New | Old", "1–9 | 9–1". Choosing the other one flips the order.
  return (
    <Pair
      label={label}
      value={secondOn ? 'second' : 'first'}
      onChange={(v) => {
        if ((v === 'second') !== secondOn) onFlip()
      }}
      options={[
        { value: 'first', label: first },
        { value: 'second', label: second },
      ]}
    />
  )
}
