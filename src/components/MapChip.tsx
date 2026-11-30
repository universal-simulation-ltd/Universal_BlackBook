import { usePanelStore, type MapFrom } from '../stores/panelStore'
import { useT } from '../i18n'
import { MapGlyph } from './ui'

/**
 * The map, among the filters (James, 2026-11-30: "Make the map icon more
 * discrete by putting it in the filters tab"). It was a button in every
 * tab's header and the phone's top bar; now a chip beside the filters —
 * Notes' and Places' filter row (on the phone, in the pull-down with the
 * search), and People's Filters panel. `from` is the tab it sits in, which
 * the phone's map page names on its back button.
 */
export function MapChip({ from, className = '' }: { from: MapFrom; className?: string }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => usePanelStore.getState().openMap(from)}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${className}`}
    >
      <MapGlyph className="h-4 w-4" />
      {t('map.title')}
    </button>
  )
}
