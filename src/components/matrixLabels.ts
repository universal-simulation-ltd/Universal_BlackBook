import { useMemo } from 'react'
import { useT } from '../i18n'
import { matrixLabels, type MatrixLabels } from '../lib/matrixNames'
import { useSettingsStore } from '../stores/settingsStore'

/** The matrix's words on screen: yours from Tune this app, else the usual ones. */
export function useMatrixLabels(): MatrixLabels {
  const t = useT()
  const names = useSettingsStore((s) => s.matrixNames)
  return useMemo(() => matrixLabels(t, names), [t, names])
}
