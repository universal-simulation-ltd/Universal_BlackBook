/* eslint-disable react-refresh/only-export-components -- the card's wash and its chooser belong together */
import type { CSSProperties } from 'react'
import { isList } from '../lib/lists'
import { cardTint, NO_TINT, TINTS } from '../lib/tint'
import type { Tag } from '../lib/types'
import { useT } from '../i18n'
import { Modal } from './Modal'

/**
 * What a card puts on the element that draws its background (lib/tint.ts):
 * the `bb-tint` wash and its colour, or nothing for a plain card. `tags` are
 * the card's own tags, already looked up (lists are left out here).
 */
export function tintProps(tint: string | undefined, tags: readonly Tag[]): { className: string; style?: CSSProperties } {
  const rgb = cardTint(
    tint,
    tags.filter((x) => !isList(x)),
  )
  return rgb ? { className: 'bb-tint', style: { '--bb-tint': rgb } as CSSProperties } : { className: '' }
}

/**
 * 🎨 Colour, a quick action on every page (James, 2026-11-30): the card's
 * pastel. "From its tags" (the default: one tag's colour, or two or three
 * mixed), "None" for a plain card, or one of the pastels. Each choice is a
 * small card drawn as it will look, and is saved at once.
 */
export function TintSheet({
  value,
  tags,
  onChange,
  onClose,
}: {
  value: string | undefined
  tags: readonly Tag[]
  onChange: (next: string | undefined) => void
  onClose: () => void
}) {
  const t = useT()
  const pick = (next: string | undefined) => {
    onChange(next)
    onClose()
  }
  const fromTags = tintProps(undefined, tags)
  const choice = (key: string, on: boolean, label: string, look: { className: string; style?: CSSProperties }, body?: React.ReactNode) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={() => pick(key === 'tags' ? undefined : key)}
      className={`flex h-14 items-center justify-center rounded-xl border bg-slate-900 px-2 text-xs font-medium text-slate-300 transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
        on ? 'ring-2 ring-orange-400' : ''
      } border-slate-800 ${look.className}`}
      style={look.style}
    >
      {body}
    </button>
  )
  return (
    <Modal phone="sheet" title={t('tint.title')} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {choice('tags', value === undefined, t('tint.from_tags'), fromTags, <span className="truncate">{t('tint.from_tags')}</span>)}
          {choice(NO_TINT, value === NO_TINT, t('tint.none'), { className: '' }, <span className="truncate">{t('tint.none')}</span>)}
        </div>
        {!fromTags.className && <p className="-mt-2 text-xs text-slate-500">{t('tint.no_tags')}</p>}
        <div className="grid grid-cols-5 gap-2">
          {TINTS.map((key) =>
            choice(key, value === key, t('tint.pick', { colour: tintName(key, t) }), tintProps(key, []), null),
          )}
        </div>
      </div>
    </Modal>
  )
}

/** A pastel's name: a swatch's own (colour.amber…), or one of the three extra. */
function tintName(key: string, t: ReturnType<typeof useT>): string {
  if (key === '#facc15') return t('tint.yellow')
  if (key === '#f472b6') return t('tint.pink')
  if (key === '#2dd4bf') return t('tint.teal')
  return key.startsWith('#') ? key : t(`colour.${key}` as Parameters<typeof t>[0])
}
