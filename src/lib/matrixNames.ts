import type { Translator } from '../i18n'
import type { Quadrant } from './todos'

/**
 * Your own names for the urgent / important matrix (James, 2026-12-10: "Allow
 * the user to rename the quadrants too … As well as the axis in place of
 * urgent and important"): the four boxes, and the two questions that sort a
 * to-do into them. Kept in Tune this app (settingsStore `matrixNames`, synced
 * like the rest of Tune). A name left empty is the usual one, in the language
 * on screen. Only the words change: the boxes, their colours and which marks
 * a to-do carries (`urgent`, `important`) stay as they are.
 */
export type MatrixNameKey = Quadrant | 'urgent' | 'important'
export type MatrixNames = Partial<Record<MatrixNameKey, string>>

export const MATRIX_NAME_KEYS: readonly MatrixNameKey[] = ['do', 'plan', 'delegate', 'later', 'urgent', 'important']
export const MATRIX_NAME_MAX = 40

/**
 * What a stored or synced value holds that is usable: strings only, cut to
 * the maximum, blank ones dropped. Kept as typed (spaces too), so a field
 * being typed into is not trimmed under the cursor; `matrixLabels` trims.
 */
export function normaliseMatrixNames(raw: unknown): MatrixNames {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const r = raw as Record<string, unknown>
  const out: MatrixNames = {}
  for (const k of MATRIX_NAME_KEYS) {
    const v = r[k]
    if (typeof v === 'string' && v.trim()) out[k] = v.slice(0, MATRIX_NAME_MAX)
  }
  return out
}

export interface MatrixLabels {
  /** A box's name: "Do first", or yours. */
  box: (q: Quadrant) => string
  /** The line under it: "Urgent and important", or the same made from your axis names. */
  note: (q: Quadrant) => string
  urgent: string
  notUrgent: string
  important: string
  notImportant: string
}

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()
const upperFirst = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)
const lowerFirst = (s: string) => s.charAt(0).toLocaleLowerCase() + s.slice(1)

/**
 * The words the matrix shows. With neither axis renamed, the notes and the
 * picker's headings are the translated ones exactly as before. With either
 * renamed, they are built from the two names ("Client and money", "Neither
 * client nor money"): yours as you typed them, the usual one lower-cased in
 * mid-sentence, and the first letter of each line upper-cased.
 */
export function matrixLabels(t: Translator, names: MatrixNames): MatrixLabels {
  const own: Partial<Record<MatrixNameKey, string>> = {}
  for (const k of MATRIX_NAME_KEYS) {
    const v = clean(names[k])
    if (v) own[k] = v
  }
  const box = (q: Quadrant) => own[q] ?? t(`todo.q_${q}` as const)
  if (!own.urgent && !own.important) {
    return {
      box,
      note: (q) => t(`todo.q_${q}_note` as const),
      urgent: t('todo.urgent'),
      notUrgent: t('todo.not_urgent'),
      important: t('todo.important'),
      notImportant: t('todo.not_important'),
    }
  }
  const a = own.urgent ?? lowerFirst(t('todo.urgent'))
  const b = own.important ?? lowerFirst(t('todo.important'))
  const notes: Record<Quadrant, string> = {
    do: t('todo.mx_both', { a, b }),
    plan: t('todo.mx_only', { yes: b, no: a }),
    delegate: t('todo.mx_only', { yes: a, no: b }),
    later: t('todo.mx_neither', { a, b }),
  }
  return {
    box,
    note: (q) => upperFirst(notes[q]),
    urgent: upperFirst(a),
    notUrgent: upperFirst(t('todo.mx_not', { name: a })),
    important: upperFirst(b),
    notImportant: upperFirst(t('todo.mx_not', { name: b })),
  }
}
