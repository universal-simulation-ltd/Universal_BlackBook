import { useEffect, useState } from 'react'
import { hasLocation, type Location } from '../lib/geo'
import { useT } from '../i18n'
import { currentTown } from './currentLocation'
import { LocationFields } from './LocationFields'
import { Modal } from './Modal'
import { btnGhost, btnPrimary, btnSubtle } from './ui'

/**
 * A place's or a person's address: Street, City, County, Country, with the towns
 * suggested (LocationFields). With none yet, it asks the device where it is
 * and fills in the nearest town, county and country — roughly where you are,
 * worked out on the device, nothing sent — and every box stays editable.
 */
export function LocationSheet({
  start,
  ask,
  hasOne,
  onSave,
  onName,
  onClose,
}: {
  start: Location
  ask: boolean
  hasOne: boolean
  onSave: (location: Location | undefined) => void
  /** A place without a name takes the name of a place found by search. */
  onName?: (name: string) => void
  onClose: () => void
}) {
  const t = useT()
  const [loc, setLoc] = useState<Location>(start)
  const [status, setStatus] = useState<'finding' | 'found' | 'failed' | null>(ask ? 'finding' : null)
  useEffect(() => {
    if (!ask) return
    let live = true
    void currentTown().then((here) => {
      if (!live) return
      if (here) {
        // What was already typed wins; the town fills the empty boxes.
        // A location picked meanwhile (a recent one, a search) stays as it is.
        setLoc((l) => (l.city || l.street ? l : { ...here, ...Object.fromEntries(Object.entries(l).filter(([k, v]) => v && k !== 'country')) }))
        setStatus('found')
      } else setStatus('failed')
    })
    return () => {
      live = false
    }
  }, [ask])
  const ok = hasLocation(loc)
  return (
    <Modal phone="sheet" title={t('place.address')} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(ok ? loc : undefined)
          onClose()
        }}
      >
        {status && (
          <p role="status" className="text-sm text-slate-400">
            {status === 'finding' ? t('place.locating') : status === 'found' ? t('place.located_rough') : t('place.locate_failed')}
          </p>
        )}
        <LocationFields withPlace={false} value={loc} onChange={setLoc} onFoundName={onName} />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {hasOne ? (
            <button
              type="button"
              className={btnSubtle}
              onClick={() => {
                onSave(undefined)
                onClose()
              }}
            >
              {t('place.remove')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>
              {t('c.cancel')}
            </button>
            <button type="submit" className={btnPrimary} disabled={!ok}>
              {t('c.save')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
