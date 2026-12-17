import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Pair, revealInRowSoon, useScrollHint, useTabReorder } from '@unisim/sdk'
import { usePhoneKit } from '../native/kit'
import type { useOrder } from './useOrder'
import { ActionChip, PickChip } from './SuiteChips'
import { UndoBar, useUndo } from './SwipeActions'
import { IconBin } from '../native/icons'
import { useSettingsStore } from '../stores/settingsStore'
import { arrangeChips, defaultFirst, type ChipLayout } from '../lib/orderChips'
import { useT } from '../i18n'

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
  id,
  label,
  options,
  state,
  after,
}: {
  /** Which row this is ('todo', 'notes', 'contacts'): where its chips' order and hidden ones are kept. */
  id: string
  label: string
  options: { id: T; label: string }[]
  state: ReturnType<typeof useOrder<T>>
  after?: (id: T) => ReactNode
}) {
  const t = useT()
  const { order, pick, dv } = state
  const kit = usePhoneKit()
  const atTop = useAtTop(Boolean(kit))
  // One line that swipes sideways when the orders run past the edge, as the
  // Notes chips do (James, 2026-12-10: "Order by should be same, one line you
  // can swipe"); the SDK's hint fades the edge with more beyond it.
  const hint = useScrollHint<HTMLDivElement>()

  // Like the tab bar (James, 2026-12-14: "reorder filters and hide them like
  // the nav, tap and hold to move and a hide space to drag it to"): on the
  // phone, hold a chip and drag it along the row, or onto the bin that rises
  // to hide it, with Undo. The SDK's useTabReorder, as the tab bar's. A "+N"
  // chip at the end opens the hidden ones; a tap on one shows it again.
  const all = useSettingsStore((s) => s.orderChips)
  const set = useSettingsStore((s) => s.set)
  const saved = all[id]
  const ids = options.map((o) => o.id)
  const arranged = arrangeChips(ids, saved)
  // The default order leads the row (James, 2026-12-14: "show the default one
  // first"). The same list goes to the drag, so a hold moves the chip it shows.
  const shown = defaultFirst(arranged.shown, dv.defaultView)
  const hidden = arranged.hidden
  const byId = new Map(options.map((o) => [o.id, o]))
  const write = (nextOrder: T[], nextHidden: T[]) =>
    set({ orderChips: { ...useSettingsStore.getState().orderChips, [id]: { order: nextOrder, hidden: nextHidden } } })
  const [peek, setPeek] = useState(false)
  // Which order has its own chips out (A–Z | Z–A, New | Old). Like Jukebox's
  // options (James, 2026-12-17: "click the parent chip to show the sibling
  // chips and hide it when the parent or sibling chip is clicked"): they used
  // to show for the chosen order all the time. A tap on an order chooses it
  // and opens its chips; a tap on the chosen one opens or closes them; one of
  // them chosen closes them.
  const [openId, setOpenId] = useState<T | null>(null)
  const before = useRef<ChipLayout | undefined>(undefined)
  const binned = useUndo<T>(async () => {
    const back = before.current
    set({ orderChips: { ...useSettingsStore.getState().orderChips, [id]: back ?? { order: [], hidden: [] } } })
  })
  const reorder = useTabReorder<T>({
    tabs: shown,
    enabled: Boolean(kit),
    onReorder: (o) => write([...o, ...hidden], hidden),
    onBin: (x) => {
      before.current = saved
      write([...shown.filter((y) => y !== x), ...hidden, x], [...hidden, x])
      binned.deleted(x)
    },
  })
  // The order on show was hidden: the first one shown takes over.
  const fallback = shown[0]
  useEffect(() => {
    if (hidden.includes(order) && fallback) pick(fallback)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the hidden set changes
  }, [hidden.join(), fallback])
  useEffect(() => {
    if (!hidden.length) setPeek(false)
  }, [hidden.length])

  // A chip picked near the row's end opens its own chips past the edge: slide
  // the row so the whole set shows (James, 2026-12-14: "scroll that bar so you
  // can see the siblings, same as we do for vertical collapsibles").
  const rowEl = useRef<HTMLDivElement | null>(null)
  // A double tap makes another order the default, and it jumps to the front:
  // slide the row back to its start so it is still in sight.
  const lastDefault = useRef(dv.defaultView)
  useEffect(() => {
    if (lastDefault.current === dv.defaultView) return
    lastDefault.current = dv.defaultView
    rowEl.current?.scrollTo({ left: 0, behavior: 'smooth' })
  }, [dv.defaultView])
  const revealChosen = () =>
    revealInRowSoon(() => rowEl.current?.querySelector('.bb-ordergroup') ?? rowEl.current?.querySelector('.u-chip[aria-pressed="true"], .u-chip[aria-checked="true"]'))

  // "Order by" stays where it is while the chips slide under the swipe
  // (James, 2026-12-14: "Keep order by where it is when swiping the bar"):
  // it sits outside the scroller, so the edge fade and the reveal act on the
  // chips alone.
  const row = (
    <div className={`${kit ? '' : 'mb-3 '}flex items-center gap-1.5`}>
    <span className="shrink-0 whitespace-nowrap text-xs text-slate-500">{label}</span>
    <div
      ref={(el) => {
        rowEl.current = el
        hint.ref(el)
        ;(reorder.barRef as { current: HTMLElement | null }).current = el
      }}
      role="group"
      aria-label={label}
      data-swipe-x="row"
      className={`bb-orderrow -mr-1 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-1 py-0.5 ${hint.className}`}
      style={hint.style}
    >
      {reorder.order.map((oid) => {
        const o = byId.get(oid)
        if (!o) return null
        const chip = (
          <PickChip
            selected={order === o.id}
            {...dv.buttonProps(o.id, o.label)}
            {...reorder.tabProps(o.id)}
            className={reorder.dragging === o.id ? 'bb-chip-lifted' : undefined}
            aria-expanded={after?.(o.id) ? openId === o.id && order === o.id : undefined}
            onClick={() => {
              const wasChosen = order === o.id
              pick(o.id)
              const next = wasChosen && openId === o.id ? null : o.id
              setOpenId(next)
              if (next) revealChosen()
            }}
          >
            {o.label}
            {dv.isSet && dv.defaultView === o.id && <span aria-hidden className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-orange-400 align-middle" />}
          </PickChip>
        )
        const chosen = order === o.id
        const extra = chosen && openId === o.id && !reorder.dragging ? after?.(o.id) : null
        // The chosen order and its own chips (A–Z | Z–A, New | Old, the
        // matrix's rename) are one set (James, 2026-12-14: "putting the full
        // chip group together parent and children"): they touch and share
        // their slanted sides (index.css ▸ .bb-ordergroup).
        // The chosen one keeps its wrapper while its children are put away
        // for a drag: swapping it out would remount the held chip, and a
        // finger's touches stop reaching a chip that has left the page.
        return chosen && after ? (
          <span
            key={o.id}
            className="bb-ordergroup"
            // A tap on one of its own chips (not the order chip, the first
            // child) puts them away again, after it has done its work: on the
            // next tick, as a tap on a Pair's label reaches its radio only
            // after this click, and closing at once removed it first.
            onClick={(e) => {
              if (!e.currentTarget.firstElementChild?.contains(e.target as Node)) window.setTimeout(() => setOpenId(null), 0)
            }}
          >
            {chip}
            {extra}
          </span>
        ) : (
          <Fragment key={o.id}>{chip}</Fragment>
        )
      })}
      {hidden.length > 0 && (
        <>
          <ActionChip className="u-chip--quiet" aria-expanded={peek} aria-label={t('order.hidden')} title={t('order.hidden')} onClick={() => {
              if (!peek) revealInRowSoon(() => [...(rowEl.current?.querySelectorAll('.bb-chip-hidden') ?? [])].pop())
              setPeek((v) => !v)
            }}>
            {peek ? '\u2212' : `+${hidden.length}`}
          </ActionChip>
          {peek &&
            hidden.map((x) => (
              <ActionChip
                key={x}
                className="u-chip--quiet bb-chip-hidden"
                aria-label={t('order.show_again', { name: byId.get(x)?.label ?? x })}
                onClick={() => write([...shown, ...hidden], hidden.filter((y) => y !== x))}
              >
                {byId.get(x)?.label ?? x}
              </ActionChip>
            ))}
        </>
      )}
    </div>
    </div>
  )
  const extras = (
    <>
      {reorder.showBin && (
        <div ref={reorder.binRef} className={`bb-tabbin${reorder.overBin ? ' hot' : ''}`} aria-hidden>
          <IconBin />
          <span>{t(reorder.overBin ? 'tab_bin_drop' : 'tab_bin_hint')}</span>
        </div>
      )}
      {binned.item && <UndoBar title="" text={t('order.binned', { name: byId.get(binned.item)?.label ?? binned.item })} onUndo={() => void binned.undo()} />}
    </>
  )
  if (!kit) return row
  return (
    <>
      <div className={`bb-orderbar${atTop || reorder.dragging ? '' : ' gone'}`} aria-hidden={!atTop || undefined}>
        {row}
      </div>
      {extras}
    </>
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
