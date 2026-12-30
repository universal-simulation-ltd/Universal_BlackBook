import { create } from 'zustand'
import { Capacitor } from '@capacitor/core'
import { addPhoto, deletePhoto, giveBackPhotos, handPhotos, isPortrait, liveOwners, PHOTO_BIN_MS, photoCounts, purgeBinned, restorePhoto, shrinkPhoto, sweepPhotos, type HandedPhoto, type Photo, type PhotoMove } from '../lib/photos'
import { currentT } from '../i18n'
import { commitPhotos, type PhotoPlan } from '../lib/photoBackup'
import { photosChanged } from '../lib/photoOnline'
import { useTodoStore } from './todoStore'
import { usePlaceStore } from './placeStore'
import { useNoteStore } from './noteStore'
import { useBookStore } from './bookStore'
import { useFamilyStore } from './familyStore'

/**
 * The photos on this device (lib/photos.ts): how many each to-do, line, place,
 * note, person and family has (for the quiet 📷 marks), and a version that ticks whenever any
 * change, so an open strip reads its photos again.
 *
 * `init` also starts the clean-up: once every list is loaded, and again
 * whenever any of them changes, the photos of records that are gone are
 * binned and the photos of records that are back are unbinned; binned ones go
 * for good a minute later.
 */
interface PhotoState {
  counts: Record<string, number>
  version: number
  /**
   * Photo sync is on for this account and the online copy is open
   * (lib/photoOnline.ts): photos travel in the encrypted online copy.
   */
  online: boolean
  setOnline: (online: boolean) => void
  /** Read the counts again (after photo sync changed what is here). */
  reload: () => Promise<void>
  init: () => void
  /** Shrink and keep what was picked. Resolves to how many did not fit (the per-item cap). */
  add: (owner: string, files: Blob[]) => Promise<number>
  /** Delete one at once; resolves to it, for Undo. */
  remove: (id: string) => Promise<Photo | null>
  restore: (photo: Photo) => Promise<void>
  /** Hand records' photos to the records they were moved to (stores/move.ts); resolves to what Undo needs. */
  hand: (moves: PhotoMove[]) => Promise<HandedPhoto[]>
  giveBack: (handed: HandedPhoto[]) => Promise<void>
  /** A backup's photos (lib/photoBackup.ts), once every list is as the backup leaves it. */
  fromBackup: (plan: PhotoPlan) => Promise<void>
}

let started = false
/** Every record that may have photos, as the lists are now. */
export const liveNow = () =>
  liveOwners({ todos: useTodoStore.getState().todos, places: usePlaceStore.getState().places, notes: useNoteStore.getState().notes, contacts: useBookStore.getState().contacts, families: useFamilyStore.getState().families })
export const loadLists = () => Promise.all([useTodoStore.getState().init(), usePlaceStore.getState().init(), useNoteStore.getState().init(), useBookStore.getState().init(), useFamilyStore.getState().init()])
let purgeTimer: ReturnType<typeof setTimeout> | undefined

export const usePhotoStore = create<PhotoState>((set, get) => {
  const refresh = async () => {
    try {
      set({ counts: await photoCounts(), version: get().version + 1 })
    } catch {
      /* no IndexedDB here: no photos */
    }
  }
  // One at a time, each reading the lists as its turn comes: a slow sweep with
  // an older list must never bin a photo whose record has since arrived.
  let sweeping: Promise<void> = Promise.resolve()
  const sweep = () => (sweeping = sweeping.then(sweepOnce))
  const sweepOnce = async () => {
    if (![useTodoStore, usePlaceStore, useNoteStore, useBookStore, useFamilyStore].every((s) => s.getState().loaded)) return
    try {
      if (await sweepPhotos(liveNow())) {
        await refresh()
        clearTimeout(purgeTimer)
        purgeTimer = setTimeout(
          () =>
            void purgeBinned().then((n) => {
              if (!n) return
              photosChanged()
              return refresh()
            }),
          PHOTO_BIN_MS + 1000,
        )
      }
    } catch {
      /* no IndexedDB here */
    }
  }
  return {
    counts: {},
    version: 0,
    online: false,
    setOnline: (online) => set({ online }),
    reload: () => refresh(),
    init: () => {
      if (started) return
      started = true
      // The clean-up needs every list loaded; load them only if there are
      // photos to look after.
      void purgeBinned()
        .then((n) => {
          if (n) photosChanged()
          return refresh()
        }, refresh)
        .then(async () => {
          if (!Object.keys(get().counts).length) return
          await loadLists()
          await sweep()
        })
      useTodoStore.subscribe((s, was) => s.todos !== was.todos || s.loaded !== was.loaded ? void sweep() : undefined)
      usePlaceStore.subscribe((s, was) => s.places !== was.places || s.loaded !== was.loaded ? void sweep() : undefined)
      useNoteStore.subscribe((s, was) => s.notes !== was.notes || s.loaded !== was.loaded ? void sweep() : undefined)
      useBookStore.subscribe((s, was) => s.contacts !== was.contacts || s.loaded !== was.loaded ? void sweep() : undefined)
      useFamilyStore.subscribe((s, was) => s.families !== was.families || s.loaded !== was.loaded ? void sweep() : undefined)
      void sweep()
    },
    add: async (owner, files) => {
      let skipped = 0
      for (const f of files) {
        try {
          const kept = await addPhoto(owner, await shrinkPhoto(f, isPortrait(owner)))
          if (!kept) skipped++
        } catch {
          skipped++
        }
      }
      await refresh()
      // From now on there are photos to look after: every list loaded, so
      // the clean-up can run.
      void loadLists().then(sweep)
      photosChanged()
      return skipped
    },
    remove: async (id) => {
      const was = await deletePhoto(id)
      await refresh()
      photosChanged()
      return was
    },
    restore: async (photo) => {
      await restorePhoto(photo)
      await refresh()
      photosChanged()
    },
    hand: async (moves) => {
      try {
        const handed = await handPhotos(moves)
        if (!handed.length) return []
        await refresh()
        photosChanged()
        return handed
      } catch {
        return [] // no IndexedDB here: no photos to move
      }
    },
    giveBack: async (handed) => {
      if (!handed.length) return
      try {
        await giveBackPhotos(handed)
      } catch {
        return
      }
      await refresh()
      photosChanged()
    },
    fromBackup: async (plan) => {
      try {
        await commitPhotos(plan)
      } finally {
        await loadLists()
        await sweep()
        await refresh()
        photosChanged()
      }
    },
  }
})

/**
 * Ask for photos: on the phone app the system's own sheet (take a photo or
 * pick from the library, @capacitor/camera); on the website a file picker
 * (which on a phone's browser offers the camera too). Resolves to what was
 * chosen, or nothing if it was cancelled.
 */
export async function pickPhotos(several = true): Promise<Blob[]> {
  if (Capacitor.isNativePlatform()) {
    const t = currentT()
    try {
      const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
      const shot = await Camera.getPhoto({
        source: CameraSource.Prompt,
        resultType: CameraResultType.Uri,
        quality: 90,
        correctOrientation: true,
        saveToGallery: false,
        promptLabelHeader: t('photo.add'),
        promptLabelPhoto: t('photo.from_library'),
        promptLabelPicture: t('photo.take'),
        promptLabelCancel: t('c.cancel'),
      })
      if (!shot.webPath) return []
      return [await (await fetch(shot.webPath)).blob()]
    } catch {
      // Cancelled, or permission refused: nothing chosen.
      return []
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = several
    input.style.display = 'none'
    let settled = false
    const finish = (files: Blob[]) => {
      if (settled) return
      settled = true
      input.remove()
      resolve(files)
    }
    input.addEventListener('change', () => finish([...(input.files ?? [])]))
    input.addEventListener('cancel', () => finish([]))
    document.body.appendChild(input)
    input.click()
  })
}
