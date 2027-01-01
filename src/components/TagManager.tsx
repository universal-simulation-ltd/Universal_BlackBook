import { useMemo, useState } from 'react'
import { useRevealOnOpen } from '@unisim/sdk'
import { isList } from '../lib/lists'
import { TAG_SWATCHES, swatch, swatchBackground } from '../lib/palette'
import { CustomColour } from './CustomColour'
import { PATTERNS } from '../lib/patterns'
import { TagMark } from './TagMark'
import { useBookStore } from '../stores/bookStore'
import { useSettingsStore } from '../stores/settingsStore'
import { Modal } from './Modal'
import { actionSwipe, deleteSwipe, SelectBar, SwipeGroup, SwipeItem, UndoBar, useHoldSelect, useUndo } from './SwipeActions'
import { usePhoneKit } from '../native/kit'
import type { TagUndo } from '../stores/bookStore'
import { useT, type Key } from '../i18n'
import { btnGhost, btnPrimary, btnSubtle, checkboxCls, fieldInput, fieldWrap } from './ui'

/**
 * Create, rename, recolour and delete tags.
 *
 * Deleting a tag never deletes the people carrying it — the count beside each
 * row says how many contacts would be un-filed, so the confirmation is a real
 * question and not a shrug. See bookStore.removeTag for the write.
 */
export function TagManager({ onClose }: { onClose: () => void }) {
  const t = useT()
  const tags = useBookStore((s) => s.tags)
  const contacts = useBookStore((s) => s.contacts)
  const addTag = useBookStore((s) => s.addTag)
  const renameTag = useBookStore((s) => s.renameTag)
  const recolourTag = useBookStore((s) => s.recolourTag)
  const setTagPattern = useBookStore((s) => s.setTagPattern)
  const removeTag = useBookStore((s) => s.removeTag)
  const setTagKind = useBookStore((s) => s.setTagKind)
  const emailLists = useSettingsStore((s) => s.emailLists)

  const [draft, setDraft] = useState('')
  const restoreTag = useBookStore((s) => s.restoreTag)
  // Delete (the swipe, or the button) takes the tag off everyone at once and
  // offers Undo, which puts it back on them all (James, 2026-10-25).
  const undo = useUndo<TagUndo[]>(async (snaps) => {
    for (const s of snaps) await restoreTag(s)
  })
  const removeMany = async (ids: string[]) => {
    const snaps: TagUndo[] = []
    for (const id of ids) {
      const snap = await removeTag(id)
      if (snap) snaps.push(snap)
    }
    if (snaps.length) undo.deleted(snaps)
  }
  const remove = (id: string) => removeMany([id])
  // One tag open at a time (James, 2026-12-13: the page was overwhelming with
  // every tag's colours and shapes showing). A closed row is just the tag's
  // mark, name and count; tapping it opens its name, colours and shapes.
  const [open, setOpen] = useState<string | null>(null)
  const revealRef = useRevealOnOpen<HTMLDivElement>()
  const rename = (id: string) => {
    setOpen(id)
    requestAnimationFrame(() => document.getElementById(`tm-name-${id}`)?.focus())
  }

  // One pass over the contacts rather than a `filter` per tag — with a few
  // hundred contacts and a dozen tags the quadratic version is the difference
  // between an instant panel and a visible stutter on a phone.
  const counts = useMemo(() => {
    const out = new Map<string, number>()
    for (const c of contacts) for (const id of c.tagIds) out.set(id, (out.get(id) ?? 0) + 1)
    return out
  }, [contacts])

  // Tags only (2026-09-18: lists must not "pollute the tags lists"). A list is
  // renamed and deleted from its own page on the Lists tab.
  const kit = usePhoneKit()
  const sorted = useMemo(
    () =>
      tags.filter((t) => !isList(t)).sort((a, b) => a.name.localeCompare(b.name, t.locale, { sensitivity: 'base' })),
    [tags, t],
  )
  const sel = useHoldSelect(sorted.map((x) => x.id), Boolean(kit))

  return (
    <Modal title={t('field.tags')} onClose={onClose} wide>
      <div className="space-y-4">
        {/* The field and its own button sit close (.u-join, SDK 0.291.0,
            BRANDING.md → Text fields: related controls join). */}
        <div className="u-join">
          <span className={fieldWrap}>
            <input
              className={fieldInput}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('tm.new_placeholder')}
              aria-label={t('tm.new_label')}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                void addTag(draft).then(() => setDraft(''))
              }}
            />
          </span>
          <button
            type="button"
            className={btnPrimary}
            disabled={!draft.trim()}
            onClick={() => void addTag(draft).then(() => setDraft(''))}
          >
            {t('c.add')}
          </button>
        </div>

        {sorted.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {t('tm.none')}
          </p>
        ) : (
          <SwipeGroup>
          <SelectBar select={sel} total={sorted.length} actions={[{ label: t('c.delete'), danger: true, onClick: (ids) => void removeMany(ids) }]} />
          <ul className="divide-y divide-slate-800">
            {sorted.map((c) => {
              const count = counts.get(c.id) ?? 0
              return (
                <li key={c.id}>
                  <SwipeItem
                    id={c.id}
                    select={sel}
                    name={c.name}
                    left={actionSwipe('edit', t('tm.rename_short'), t('tm.rename', { name: c.name }), () => rename(c.id))}
                    right={deleteSwipe(c.name, () => void remove(c.id))}
                  >
                  <div className="bg-slate-900 py-1">
                  <button
                    type="button"
                    aria-expanded={open === c.id}
                    onClick={() => setOpen(open === c.id ? null : c.id)}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-lg px-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  >
                    <TagMark colour={swatch(c.colour).dot} stops={swatch(c.colour).stops} pattern={c.pattern} className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-100">{c.name}</span>
                    <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                      {t.plural('c.contacts', count)}
                    </span>
                    <svg aria-hidden viewBox="0 0 16 16" className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open === c.id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.75">
                      <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {open === c.id && (
                  <div ref={revealRef} className="space-y-3 pb-3 pl-7 pt-1">
                  <div className="u-join">
                    <span className={`${fieldWrap} flex-1`}>
                      <input
                        id={`tm-name-${c.id}`}
                        className={fieldInput}
                        value={c.name}
                        aria-label={t('tm.rename', { name: c.name })}
                        onChange={(e) => void renameTag(c.id, e.target.value)}
                      />
                    </span>
                    <button
                      type="button"
                      className={btnSubtle}
                      onClick={() => void remove(c.id)}
                      aria-label={t('swipe.delete_label', { name: c.name })}
                    >
                      {t('c.delete')}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {TAG_SWATCHES.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        aria-label={t('tm.colour_for', { colour: t(`colour.${s.name}` as Key), name: c.name })}
                        aria-pressed={c.colour === s.key}
                        onClick={() => void recolourTag(c.id, s.key)}
                        className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                          c.colour === s.key ? 'border-slate-100' : 'border-transparent'
                        }`}
                        style={{ background: swatchBackground(s) }}
                      />
                    ))}
                    <CustomColour value={c.colour} onPick={(hex) => void recolourTag(c.id, hex)} label={t('tags.custom_colour_for', { name: c.name })} />
                  </div>
                  {/* The pattern, any colour (2026-10-25): two tags of one
                      colour told apart by shape, colour-blind or not. */}
                  <div role="group" aria-label={t('tm.pattern_for', { name: c.name })} className="flex flex-wrap gap-2">
                    {([undefined, ...PATTERNS] as const).map((p) => (
                      <button
                        key={p ?? 'plain'}
                        type="button"
                        aria-label={t(p ? (`pattern.${p}` as Key) : 'pattern.plain')}
                        title={t(p ? (`pattern.${p}` as Key) : 'pattern.plain')}
                        aria-pressed={(c.pattern ?? undefined) === p}
                        onClick={() => void setTagPattern(c.id, p)}
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                          (c.pattern ?? undefined) === p ? 'border-slate-100 bg-slate-800' : 'border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <TagMark colour={swatch(c.colour).dot} stops={swatch(c.colour).stops} pattern={p} className="h-5 w-5" />
                      </button>
                    ))}
                  </div>
                  {/* Tag → list. Only with Email lists on, and it is how a list
                      made before lists were their own kind (as a plain tag)
                      becomes one — after which it leaves this panel for the
                      Lists tab. Membership is untouched. */}
                  {emailLists && (
                    <label className="flex min-h-[44px] items-center gap-3 text-xs text-slate-400">
                      <input
                        type="checkbox"
                        className={checkboxCls}
                        checked={false}
                        onChange={(e) => e.target.checked && void setTagKind(c.id, 'list')}
                      />
                      {t('tm.is_list')}
                    </label>
                  )}
                  </div>
                  )}
                  </div>
                  </SwipeItem>
                </li>
              )
            })}
          </ul>
          </SwipeGroup>
        )}
        {undo.item && (
          <UndoBar
            title=""
            text={
              undo.item.length > 1
                ? t.plural('sel.deleted', undo.item.length)
                : undo.item[0].contactIds.length
                  ? t.plural('tm.deleted_on', undo.item[0].contactIds.length, { name: undo.item[0].tag.name })
                  : t('tm.deleted', { name: undo.item[0].tag.name })
            }
            onUndo={() => void undo.undo()}
          />
        )}

        <div className="flex justify-end border-t border-slate-800 pt-4">
          <button type="button" className={btnGhost} onClick={onClose}>
            {t('c.done')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
