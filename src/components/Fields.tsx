import { useId } from 'react'
import { showValue, type NoteTemplate, type TemplateField, type Templated } from '../lib/templates'
import { phoneScreens } from '../native/shell'
import { useT } from '../i18n'
import { Linked } from './TextInPlace'
import { fieldInput, fieldWrap, label } from './ui'

/** A templated note's (or to-do's) fields, as label and value, for the view. */
export function FieldValues({ note, template }: { note: Pick<Templated, 'fields'>; template: NoteTemplate }) {
  const t = useT()
  const filled = template.fields.filter((f) => note.fields?.[f.id]?.trim())
  if (filled.length === 0) return null
  const list = (
    <dl className={`grid grid-cols-1 gap-3 ${phoneScreens() ? 'rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-3' : ''}`}>
      {filled.map((f) => (
        <div key={f.id} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{f.label}</dt>
          <dd className="break-words text-base text-slate-100">
            {f.type === 'link' ? <Linked text={linkText(note.fields![f.id])} /> : showValue(f.type, note.fields![f.id], t.locale)}
          </dd>
        </div>
      ))}
    </dl>
  )
  if (phoneScreens()) return list
  // The record's values, under its template's name: the suite's Key box on
  // the website (BRANDING.md → Boxes, C), the tab neutral.
  return (
    <div className="u-box u-box--key mt-3 border-slate-800 bg-slate-900 px-3.5 pb-3 pt-6">
      <span className="u-box__key">{template.name || t('c.untitled')}</span>
      {list}
    </div>
  )
}

/** A link field as the linkifier wants it: a bare "example.com/x" becomes https://. */
function linkText(v: string): string {
  const s = v.trim()
  return /^(https?:\/\/|www\.)/i.test(s) || !/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) ? s : `https://${s}`
}

/** One field's box in the form, by its kind. */
export function FieldInput({ field, value, onChange }: { field: TemplateField; value: string; onChange: (v: string) => void }) {
  const id = useId()
  // A link is plain text with the web keyboard: a url box in a form turns
  // down "example.com", which opens fine (linkText).
  const type = field.type === 'date' ? 'date' : 'text'
  return (
    <div>
      <label htmlFor={id} className={label}>
        {field.label}
      </label>
      <span className={fieldWrap}>
        <input
          id={id}
          className={fieldInput}
          type={type}
          inputMode={field.type === 'number' ? 'decimal' : field.type === 'link' ? 'url' : undefined}
          autoCapitalize={field.type === 'link' ? 'off' : undefined}
          autoCorrect={field.type === 'link' ? 'off' : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </div>
  )
}
