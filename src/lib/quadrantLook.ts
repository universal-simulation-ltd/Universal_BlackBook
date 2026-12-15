import type { Quadrant } from './todos'

/** Each matrix box's emoji and colours: the To-do tab and Tune this app's Matrix names. */
export const QUADRANT_LOOK: Record<Quadrant, { emoji: string; box: string; text: string }> = {
  do: { emoji: '\u{1F525}', box: 'border-orange-500/40 bg-orange-500/5', text: 'text-orange-300' },
  plan: { emoji: '\u{1F4C5}', box: 'border-sky-500/40 bg-sky-500/5', text: 'text-sky-300' },
  delegate: { emoji: '\u{23F3}', box: 'border-violet-500/40 bg-violet-500/5', text: 'text-violet-300' },
  later: { emoji: '\u{2615}', box: 'border-slate-800 bg-slate-900/40', text: 'text-slate-300' },
}

/** Uncategorised: the to-dos not on the matrix yet, above the four boxes. */
export const UNSORTED_LOOK = { emoji: '\u{1F4E5}', box: 'border-dashed border-slate-700 bg-slate-900/20', text: 'text-slate-300' }
