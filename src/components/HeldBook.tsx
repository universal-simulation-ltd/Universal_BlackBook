import { useState } from 'react'
import { useRevealOnOpen, useUniversal, useUser } from '@unisim/sdk'
import { usePhoneKit } from '../native/kit'
import { useGoTab } from '../stores/searchStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useSyncStore } from '../stores/syncStore'
import { btnGhost, btnPrimary } from './ui'
import { useT } from '../i18n'

/**
 * The book on this device is another account's and not all of it is online
 * (syncStore 'held'): says so for as long as it is true, with switching back
 * as the way out. Adding it to this account is asked first, because that is
 * the mixing of two accounts this state exists to prevent.
 *
 * The switch itself is the SDK's, in the account part of Tune this app (on the
 * phone, Sign out is there). Draws nothing in any other state.
 */
export function HeldBook({ className = '', onDone }: { className?: string; onDone?: () => void }) {
  const t = useT()
  const { supabase } = useUniversal()
  const { user } = useUser()
  const state = useSyncStore((s) => s.state)
  const takeOver = useSyncStore((s) => s.takeOver)
  const openTune = useSettingsStore((s) => s.openTune)
  const kit = usePhoneKit()
  const goTab = useGoTab((s) => s.go)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const revealRef = useRevealOnOpen()
  if (state !== 'held' || !user) return null

  return (
    <div role="status" className={`space-y-2.5 rounded-xl border border-orange-900/60 bg-orange-950/30 px-4 py-3 ${className}`}>
      <p className="text-sm font-semibold text-orange-200">{t('held.title')}</p>
      <p className="text-sm text-slate-300">{t('held.body')}</p>
      {asking ? (
        <div ref={revealRef} className="space-y-2.5 border-t border-orange-900/60 pt-2.5">
          <p className="text-sm font-semibold text-orange-200">{t('held.add_title')}</p>
          <p className="text-sm text-slate-300">{t('held.add_body')}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                await takeOver(supabase, user.id)
                setBusy(false)
                setAsking(false)
              }}
            >
              {busy ? t('held.adding') : t('held.add')}
            </button>
            <button type="button" className={btnGhost} disabled={busy} onClick={() => setAsking(false)}>
              {t('c.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              onDone?.()
              // On the phone Tune is a tab of its own, with Account in it.
              if (kit) goTab('tune')
              else {
                openTune()
                // The dialog opens at its top, with the account further down.
                // No such part (signed out meanwhile): it stays at the top.
                setTimeout(() => document.querySelector('[data-testid="unisim-prefs-account"]')?.scrollIntoView({ block: 'center' }), 100)
              }
            }}
          >
            {t('held.switch')}
          </button>
          <button type="button" className={btnGhost} onClick={() => setAsking(true)}>
            {t('held.add')}
          </button>
        </div>
      )}
    </div>
  )
}
