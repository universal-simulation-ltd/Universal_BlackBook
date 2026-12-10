import { Modal } from './Modal'
import { TagPicker } from './TagPicker'
import { useT } from '../i18n'

/**
 * The 🏷️ Tags quick action (James, 2026-11-05: "add Tags as an option in the
 * quick action buttons"): the same picker Fine-tune has, on its own page, so
 * a note's or a person's tags change without opening the whole form. Every
 * toggle is written straight away, like the 👤 link sheet beside it. Tags
 * only: `value` is the item's whole `tagIds`, and a contact's lists ride
 * through TagPicker untouched. The whole list is open on arrival: the tags
 * are all this page is for.
 *
 * On the phone it is a drawer, not a page (James, 2026-12-10: "clicking an
 * option doesn't auto close so that you can see it registered. To accept it
 * they just click off the drawer, no need for an apply button"): a tap on a
 * tag lights it and the drawer stays; a tap above it, or a swipe down, shuts
 * it. `backLabel` only matters on a page, so it is unused there.
 */
export function TagSheet({
  value,
  onChange,
  onClose,
  backLabel,
}: {
  value: string[]
  onChange: (next: string[]) => void
  onClose: () => void
  backLabel?: string
}) {
  const t = useT()
  return (
    <Modal phone="sheet" title={t('field.tags')} onClose={onClose} backLabel={backLabel}>
      <TagPicker value={value} onChange={onChange} open />
    </Modal>
  )
}
