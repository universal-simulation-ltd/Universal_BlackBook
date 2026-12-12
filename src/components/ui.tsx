import type { ReactNode } from 'react'
import { buttonClass } from '@unisim/sdk'
import { phoneScreens } from '../native/shell'

// Shared class strings — one visual language across the app.
//
// ⚠️ NOT A SINGLE `dark:` VARIANT IN THIS FILE, and none is wanted. These are
// written in the dark palette the app was designed in, and index.css repaints
// that palette for Light (and for the phone app's own look) by redefining the
// colour variables the classes compile to. So one class string serves every
// theme, and a new component cannot forget its light half.
//
// The roles: page slate-950, panels slate-900, hairlines slate-800, body text
// slate-200, secondary slate-400, the accent orange (the suite's #fe8c01 in
// Dark, #e05504 in Light, the ribbon red on the phone).

/**
 * A tab's heading. On the phone every tab has the same one as Contacts — the
 * big serif title, nothing under it (James, 2026-10-26); the website keeps its
 * smaller heading with the intro line.
 */
export const tabHeading = 'text-xl font-semibold text-slate-100 sm:text-2xl'

// The website's buttons are the suite's key buttons (SDK 0.216, BRANDING.md →
// Buttons, 2026-11-04; main.tsx installs their CSS). The phone app keeps its own
// paper-and-ribbon buttons (store-listings §7: its own look), and these
// components serve both, so each string is decided once, for the screens this
// run shows (native/shell.ts). Primary is once per view; a <BtnKey> holds the icon.
const PHONE = phoneScreens()

export const btnPrimary = PHONE
  ? 'rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-orange-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-40'
  : buttonClass('primary')

export const btnGhost = PHONE
  ? 'rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:cursor-not-allowed disabled:opacity-40'
  : buttonClass()

export const btnDanger = PHONE
  ? 'rounded-lg border border-rose-900 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400'
  : buttonClass('danger')

/** Small row actions (Edit, Forget, Clear). The quiet rank on the website. */
export const btnSubtle = PHONE
  ? 'rounded-md px-2 py-1 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'
  : buttonClass('quiet', 'sm')

/** A hand-rolled button's classes: the suite's on the website, its own on the phone. */
export const onWeb = (web: string, phone: string) => (PHONE ? phone : web)

// The suite's box marks (BRANDING.md → Boxes; main.tsx installs their CSS),
// on the website only: the phone app keeps its own paper look, as with the
// buttons. Orbit (A) goes on a card you tap to open something, the Viewfinder
// with nothing in frame (D, all four corners muted, no outline) on an empty
// state. The Key box (C) is written where it is used, with its tab.

/** A row or card that opens something: the Orbit corner, row size (14px corners). */
export const orbitRow = PHONE ? 'rounded-xl' : 'u-box u-box--orbit u-box--row'

/** A bigger card that opens something: the Orbit corner, card size (18px corners). */
export const orbitCard = PHONE ? 'rounded-2xl' : 'u-box u-box--orbit'

/** An empty state's box: the Viewfinder, empty, on the website; the phone keeps its dashed outline. */
export const emptyBox = PHONE ? 'rounded-2xl border border-dashed border-slate-800' : 'u-box u-box--frame u-box--empty'

/**
 * A key button's icon block, its first child. Nothing on the phone, whose
 * buttons have no key.
 */
export function BtnKey({ children }: { children: ReactNode }) {
  if (PHONE) return null
  return (
    <span className="u-btn__key" aria-hidden>
      {children}
    </span>
  )
}

const keyIcon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)
export const PlusIcon = () => keyIcon('M12 5v14M5 12h14')
export const CheckIcon = () => keyIcon('M5 12.5l4.5 4.5L19 7.5')

// `min-w-0` on every control is load-bearing on a phone: without it a field's
// intrinsic width forces its grid or flex track wider than the screen. Touch
// devices also get a 16px font floor (index.css) so focusing a field cannot
// make iOS zoom the page and leave the right-hand edge unreachable.
//
// ⚠️ `inputBase` carries NO WIDTH, and that is the whole reason it exists.
// `inputCls` is it plus `w-full`, which is what almost every field wants — but
// a narrow field written as `${inputCls} w-24` does NOT get 6rem. Tailwind
// resolves a conflict by CSS SOURCE ORDER, not by the order of the class
// string, and `.w-full` is emitted after `.w-24`, so `w-full` wins and the
// field silently goes full width. That shipped: the birthday year box was
// full width and wrapped onto its own line under Day and Month. Anything
// narrower than the container composes from `inputBase`.
export const inputBase =
  'min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500'

export const inputCls = `w-full ${inputBase}`

export const selectCls =
  'min-w-0 max-w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-slate-100 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500'

export const textareaCls = `${inputCls} resize-y leading-relaxed`

export const card = 'rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-lg shadow-black/20 sm:p-5'

export const label = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400'

export const checkboxCls =
  'h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-950 accent-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'

/**
 * A setting that is on or off, drawn as a small switch rather than a tick box
 * (James, 2026-12-12: "Try tick boxes as small switches"). Still a real
 * checkbox underneath, so labels, keyboards and screen readers work as before;
 * `.bb-switch` in index.css draws the track and knob. For settings only: a
 * tick box that picks things (tags, rows) stays a tick box.
 */
export const switchCls = 'bb-switch'

/** A choice of one among several (Tune this app ▸ Opens on): the tick box's round twin. */
export const radioCls =
  'h-4 w-4 shrink-0 rounded-full border-slate-600 bg-slate-950 accent-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'

/**
 * The suite's Tune glyph: the same two sliders the SDK draws on its Tune this
 * app button, so a Fine-tune button that shows the icon instead of the word
 * reads as the same family of control (James, 2026-10-10).
 */
export function TuneGlyph({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="8" cy="17" r="2.2" />
    </svg>
  )
}

/** A folded map: the website's Map button (James, 2026-11-19: "replace 'Map' with the icon of a map"), as the phone's top bar draws it. */
export function MapGlyph({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4ZM9 4v14M15 6v14" />
    </svg>
  )
}

/** A pushpin: filled when pinned, outlined when not. Fine-tune ▸ Pin. */
export function PinGlyph({ filled, className = 'h-4 w-4' }: { filled: boolean; className?: string }) {
  return filled ? (
    <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden>
      <path d="M7 2.75A.75.75 0 0 1 7.75 2h4.5a.75.75 0 0 1 0 1.5H12v4.1l2.55 2.55a.75.75 0 0 1-.53 1.28h-3.27v5.82a.75.75 0 0 1-1.5 0v-5.82H5.98a.75.75 0 0 1-.53-1.28L8 7.6V3.5h-.25A.75.75 0 0 1 7 2.75Z" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7.75 2.75h4.5M8.75 2.75v5.1L6 10.6h8l-2.75-2.75v-5.1M10 10.6v6.65" />
    </svg>
  )
}
