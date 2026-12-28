import { usePlaceStore } from '../stores/placeStore'
import { useSettingsStore } from '../stores/settingsStore'

/**
 * Whether a person is linked to any place, so their card in People shows 📍
 * (James, 2026-12-19: "When linking a place to a person, it should still show
 * the location pin in the list of cards"). Any linked place counts, with or
 * without an address. A boolean selector, so a card redraws only when its own
 * answer changes. Places switched off in Tune: no.
 */
export function useLinkedToPlace(contactId: string): boolean {
  const placesOn = useSettingsStore((s) => s.places)
  const linked = usePlaceStore((s) => s.places.some((p) => p.contactIds?.includes(contactId)))
  return placesOn && linked
}
