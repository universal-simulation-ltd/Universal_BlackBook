import { useEffect, useRef } from 'react'
import { useT } from '../i18n'
import { MATRIX_NAME_MAX, type MatrixNameKey } from '../lib/matrixNames'
import { QUADRANT_LOOK } from '../lib/quadrantLook'
import { QUADRANTS } from '../lib/todos'
import { useSettingsStore } from '../stores/settingsStore'
import { fieldInput, fieldWrap } from './ui'

/**
 * Tune this app ▸ Matrix names (James, 2026-12-10: "Allow the user to rename
 * the quadrants too … As well as the axis in place of urgent and important").
 * One box per name, the usual name as its placeholder; saved as you type (no
 * Done), empty = the usual name. Shown while the To-do tab is on. The ✏️ by
 * Order by ▸ Matrix opens Tune here.
 */
export function MatrixNamesPreference() {
  const t = useT()
  const todos = useSettingsStore((s) => s.todos)
  const names = useSettingsStore((s) => s.matrixNames)
  const set = useSettingsStore((s) => s.set)
  const focus = useSettingsStore((s) => s.tune?.focus ?? null)
  const ref = useRef<HTMLFieldSetElement>(null)
  useEffect(() => {
    if (focus === 'matrix') ref.current?.scrollIntoView({ block: 'start' })
  }, [focus])
  if (!todos) return null

  const change = (k: MatrixNameKey, v: string) => {
    const next = { ...names }
    if (v.trim()) next[k] = v.slice(0, MATRIX_NAME_MAX)
    else delete next[k]
    set({ matrixNames: next })
  }
  const field = (k: MatrixNameKey, usual: string, emoji?: string) => (
    <label key={k} className="flex items-center gap-2 py-1">
      {emoji && (
        <span aria-hidden className="w-5 text-center">
          {emoji}
        </span>
      )}
      <span className={fieldWrap}>
        <input
          type="text"
          className={fieldInput}
          value={names[k] ?? ''}
          placeholder={usual}
          aria-label={usual}
          maxLength={MATRIX_NAME_MAX}
          autoComplete="off"
          onChange={(e) => change(k, e.target.value)}
        />
      </span>
    </label>
  )

  return (
    <fieldset ref={ref} className="mt-3 border-t border-slate-800 pt-3">
      <legend className="sr-only">{t('pref.matrix_names')}</legend>
      <p aria-hidden className="text-sm font-medium text-slate-200">
        {t('pref.matrix_names')}
      </p>
      <p className="mb-2 mt-0.5 text-xs text-slate-400">{t('pref.matrix_names_note')}</p>
      <p className="mt-1 text-xs font-semibold text-slate-400">{t('pref.matrix_boxes')}</p>
      <div className="grid gap-x-4 sm:grid-cols-2">{QUADRANTS.map((q) => field(q, t(`todo.q_${q}` as const), QUADRANT_LOOK[q].emoji))}</div>
      <p className="mt-2 text-xs font-semibold text-slate-400">{t('pref.matrix_axes')}</p>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {field('urgent', t('todo.urgent'))}
        {field('important', t('todo.important'))}
      </div>
    </fieldset>
  )
}
