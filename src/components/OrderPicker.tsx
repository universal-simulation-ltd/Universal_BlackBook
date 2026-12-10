import { Fragment, useEffect, useState, type ReactNode } from 'react'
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
  const row = (
    <div role="group" aria-label={label} className={kit ? 'flex flex-wrap items-center gap-1.5' : 'mb-3 flex flex-wrap items-center gap-1.5'}>
      <span className="text-xs text-slate-500">{label}</span>
      {options.map((o) => (
        <Fragment key={o.id}>
          <PickChip selected={order === o.id} {...dv.buttonProps(o.id, o.label)} onClick={() => pick(o.id)}>
            {o.label}
            {dv.isSet && dv.defaultView === o.id && <span aria-hidden className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-orange-400 align-middle" />}
          </PickChip>
          {order === o.id && after?.(o.id)}
        </Fragment>
      ))}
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
export function DirectionSwitch({ top, bottom, up = false, label, onFlip }: { top: string; bottom: string; up?: boolean; label: string; onFlip: () => void }) {
  return (
    <button
      type="button"
      onClick={onFlip}
      aria-label={label}
      title={label}
      className="inline-flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-lg border border-slate-700 px-1.5 text-[10px] font-bold leading-none text-slate-300 hover:border-slate-500 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
    >
      <span aria-hidden className="flex flex-col items-center gap-px">
        <span>{top}</span>
        <span>{bottom}</span>
      </span>
      <svg aria-hidden viewBox="0 0 12 20" className={`h-4 w-2.5 transition-transform duration-200 ${up ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3v14M2.5 13.5 6 17l3.5-3.5" />
      </svg>
    </button>
  )
}
