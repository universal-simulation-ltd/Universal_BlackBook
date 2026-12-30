import type { ReactNode } from 'react'
import { onWeb } from './ui'

export interface TopCard {
  id: string
  /** What it is here for: "Last added: today". */
  label: string
  card: ReactNode
}

/**
 * The cards over a list: the last added and the last edited (and People's
 * pinned), one row that swipes sideways. People had it first (James,
 * 2026-12-28: "show one last edited one last added, maybe as a carousel");
 * Notes, Places and To-do since 2026-12-30 ("add the same cards at the top of
 * notes and any other relevant category").
 *
 * On a phone the next card shows at the edge, which is what says it swipes;
 * from sm the cards are the width of the list's own columns. A lone card fills
 * the phone's width. The orange ring is drawn outside the card, so the row has
 * 4px of room all round and snaps short of its edge by as much (scroll-p-1):
 * without it a snapped card lost that side of its ring.
 */
export function RecentCards({ heading, headingId, cards, before }: { heading: string; headingId: string; cards: TopCard[]; before?: ReactNode }) {
  if (cards.length === 0) return null
  return (
    <section aria-labelledby={headingId} className="mb-3">
      {/* Each card says what it is, so the heading is for screen readers. */}
      <h2 id={headingId} className="sr-only">
        {heading}
      </h2>
      {before}
      <ul
        data-swipe-x="row"
        className="-m-1 flex snap-x snap-mandatory scroll-p-1 gap-2 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none] sm:[scrollbar-width:thin] [&::-webkit-scrollbar]:hidden sm:[&::-webkit-scrollbar]:block"
      >
        {cards.map(({ id, label, card }) => (
          <li
            key={id}
            className={`flex shrink-0 snap-start flex-col ${cards.length > 1 ? 'w-[88%]' : 'w-full'} sm:w-[calc((100%-0.5rem)/2)] xl:w-[calc((100%-1rem)/3)]`}
          >
            <p className="mb-1 px-1 text-xs text-slate-500">{label}</p>
            {/* The orange ring says "this one is not part of the list": the
                same entry is in its usual place below, and two identical cards
                read as a duplicate. No swipe row either: here sideways moves
                the carousel. */}
            <div className={`flex-1 ${onWeb('rounded-[14px]', 'rounded-xl')} ring-1 ring-orange-500/40`}>{card}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}
