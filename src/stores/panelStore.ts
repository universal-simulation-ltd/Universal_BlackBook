import { create } from 'zustand'

/**
 * Which of the app's panels is open — Tags, Backup/import/export, Online
 * backup, the PIN lock, Delete all data. On the website each is a dialog over
 * the list; on the phone each is a page (src/native/). One store rather than
 * App's own state, so the phone's Tune tab and the website's Actions menu open
 * the same thing the same way. Not saved: it is a panel being open.
 */
export type Panel = 'tags' | 'import' | 'io' | 'cloud' | 'lock' | 'wipe' | 'templates' | 'map'

/**
 * The tab the map was opened from (MapChip): People, Notes or Places. On the
 * phone the map page's back button names it, not always "People".
 */
export type MapFrom = 'contacts' | 'notes' | 'places'

interface PanelState {
  panel: Panel | null
  mapFrom: MapFrom
  open: (panel: Panel) => void
  openMap: (from: MapFrom) => void
  close: () => void
}

export const usePanelStore = create<PanelState>((set) => ({
  panel: null,
  mapFrom: 'contacts',
  open: (panel) => set({ panel }),
  openMap: (mapFrom) => set({ panel: 'map', mapFrom }),
  close: () => set({ panel: null }),
}))
