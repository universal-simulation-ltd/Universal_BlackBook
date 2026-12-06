import { usePanelStore, type MapFrom } from '../stores/panelStore'
import { useT } from '../i18n'
import { MapGlyph } from './ui'
import { ActionChip } from './SuiteChips'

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
    <ActionChip onClick={() => usePanelStore.getState().openMap(from)} icon={<MapGlyph />} className={className}>
      {t('map.title')}
    </ActionChip>
  )
}
