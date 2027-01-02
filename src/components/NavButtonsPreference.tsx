import { useState } from 'react'
import { newId } from '../lib/id'
import { isList } from '../lib/lists'
import { barOrder, fromBar, NAV_ICONS, NAV_LIMITS, NAV_TABS, NAV_VIEWS, type NavButton, type NavIcon } from '../lib/navButtons'
import { availableTabs } from '../lib/shownTabs'
import { withShownOrder } from '../lib/tabs'
import { phoneScreens } from '../native/shell'
import { useBookStore } from '../stores/bookStore'
import { useNoteTemplates, useTodoKinds } from '../stores/noteStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useT, type Key } from '../i18n'
import { NAV_TAB_LABEL, NavGlyph, navName, navViewLabel } from './navButton'
import { PickChip } from './SuiteChips'
import { TagChip } from './TagChip'
import { TagCombo } from './TagCombo'
import { btnDanger, btnGhost, fieldInput, fieldWrap, label } from './ui'

const moveCls =
  'h-9 w-9 shrink-0 rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'

/**
 * Tune this app ▸ Your own buttons (James, 2026-12-30; lib/navButtons.ts), under
 * Tab order: each opens a tab on a view and tags of your own, beside the tab
 * itself. Tap one to fine-tune it where it is; changes save as they are made.
 */
export function NavButtonsPreference() {
  const t = useT()
  const s = useSettingsStore()
  const [open, setOpen] = useState<string | null>(null)
  const buttons = s.navButtons
  const shown = availableTabs(s.emailLists, s.todos, s.notes, s.tabOrder, !phoneScreens() || s.contacts, s.places, s.routines)
  const bar = barOrder(shown, buttons)
  const mine = bar.map((id) => buttons.find((b) => b.id === id)).filter((b): b is NavButton => Boolean(b))
  const patch = (id: string, fields: Partial<NavButton>) => s.set({ navButtons: buttons.map((b) => (b.id === id ? { ...b, ...fields } : b)) })
  const move = (id: string, by: number) => {
    const next = bar.filter((x) => x !== id)
    next.splice(bar.indexOf(id) + by, 0, id)
    const back = fromBar(next, buttons)
    s.set({ navButtons: back.buttons, tabOrder: withShownOrder(s.tabOrder, back.tabs) })
  }
  const add = () => {
    const id = `nav-${newId()}`
    // Beside the To-do tab, where the first one is most likely to belong.
    const after = bar.indexOf('todos')
    const next = [...bar]
    next.splice(after < 0 ? bar.length : after + 1, 0, id)
    const all: NavButton[] = [...buttons, { id, name: '', icon: 'star', tab: 'todos', view: 'matrix', tagIds: [], pos: 0 }]
    s.set({ navButtons: fromBar(next, all).buttons })
    setOpen(id)
  }

  return (
    <fieldset className="mt-3 border-t border-slate-800 pt-3">
      <legend className="sr-only">{t('nav.title')}</legend>
      <p aria-hidden className="text-sm font-medium text-slate-200">
        {t('nav.title')}
      </p>
      <p className="mb-2 mt-0.5 text-xs text-slate-400">{t('nav.note')}</p>
      {mine.length > 0 && (
        <ul className="mb-2 space-y-1">
          {mine.map((b) => {
            const at = bar.indexOf(b.id)
            const name = navName(t, b)
            return (
              <li key={b.id} className={`rounded-lg border bg-slate-900 ${open === b.id ? 'border-orange-500/60' : 'border-slate-800'}`}>
                <div className="flex min-h-[44px] items-center gap-1 pr-2">
                  <button
                    type="button"
                    aria-expanded={open === b.id}
                    aria-label={t('nav.tune', { name })}
                    onClick={() => setOpen((o) => (o === b.id ? null : b.id))}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg px-3 text-left text-sm text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  >
                    <NavGlyph icon={b.icon} className="h-5 w-5 shrink-0 text-orange-400" />
                    <span className="min-w-0 truncate">{name}</span>
                  </button>
                  <button type="button" className={moveCls} aria-label={t('pref.tab_up', { name })} disabled={at === 0} onClick={() => move(b.id, -1)}>
                    <Arrow />
                  </button>
                  <button type="button" className={moveCls} aria-label={t('pref.tab_down', { name })} disabled={at === bar.length - 1} onClick={() => move(b.id, 1)}>
                    <Arrow down />
                  </button>
                </div>
                {open === b.id && (
                  <Editor
                    button={b}
                    patch={(f) => patch(b.id, f)}
                    onDelete={() => {
                      s.set({ navButtons: buttons.filter((x) => x.id !== b.id) })
                      setOpen(null)
                    }}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
      {buttons.length < NAV_LIMITS.buttons && (
        <button type="button" className={btnGhost} onClick={add}>
          {t('nav.add')}
        </button>
      )}
    </fieldset>
  )
}

function Editor({ button: b, patch, onDelete }: { button: NavButton; patch: (f: Partial<NavButton>) => void; onDelete: () => void }) {
  const t = useT()
  const tags = useBookStore((s) => s.tags).filter((x) => !isList(x))
  const noteTemplates = useNoteTemplates()
  const kinds = useTodoKinds()
  // A kind is a view of its own on To-do, beside Deadline and Matrix.
  const boxes = b.view === 'deadline' || b.view === 'matrix'
  const templates = b.tab === 'notes' ? noteTemplates : b.tab === 'todos' && !boxes ? kinds : []
  const showing = t(b.tab === 'todos' ? 'todo.kind' : 'tpl.filter')
  const views = NAV_VIEWS[b.tab]?.views ?? []
  const toggle = (id: string) => patch({ tagIds: b.tagIds.includes(id) ? b.tagIds.filter((x) => x !== id) : [...b.tagIds, id] })
  return (
    <div className="space-y-4 border-t border-slate-800 p-3">
      <label className="block">
        <span className={label}>{t('form.name')}</span>
        <span className={fieldWrap}>
          <input
            type="text"
            className={fieldInput}
            value={b.name}
            maxLength={NAV_LIMITS.name}
            placeholder={navName(t, { ...b, name: '' })}
            enterKeyHint="done"
            autoComplete="off"
            onChange={(e) => patch({ name: e.target.value })}
            onKeyDown={(e) => {
              // Not the Tune dialog's own form.
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
          />
        </span>
      </label>
      <div role="group" aria-label={t('nav.icon')}>
        <span className={label}>{t('nav.icon')}</span>
        <div className="flex flex-wrap gap-1">
          {NAV_ICONS.map((i: NavIcon) => (
            <button
              key={i}
              type="button"
              aria-pressed={b.icon === i}
              aria-label={t(`nav.icon_${i}` as Key)}
              title={t(`nav.icon_${i}` as Key)}
              onClick={() => patch({ icon: i })}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                b.icon === i ? 'border-orange-500 bg-orange-500/10 text-orange-300' : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              <NavGlyph icon={i} />
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label={t('nav.opens')}>
        <span className={label}>{t('nav.opens')}</span>
        <div className="u-chips" data-u-density="regular">
          {NAV_TABS.map((tab) => (
            // Another tab has views and templates of its own.
            <PickChip key={tab} selected={b.tab === tab} onClick={() => b.tab !== tab && patch({ tab, view: NAV_VIEWS[tab]?.views[0], templateId: undefined })}>
              {t(NAV_TAB_LABEL[tab])}
            </PickChip>
          ))}
        </div>
      </div>
      {views.length > 0 && (
        <div role="group" aria-label={t('routine.view')}>
          <span className={label}>{t('routine.view')}</span>
          <div className="u-chips" data-u-density="regular">
            {views.map((v) => (
              <PickChip key={v} selected={b.view === v} onClick={() => patch({ view: v, ...(v === 'deadline' || v === 'matrix' ? { templateId: undefined } : {}) })}>
                {navViewLabel(t, b.tab, v)}
              </PickChip>
            ))}
          </div>
        </div>
      )}
      {templates.length > 0 && (
        <div role="group" aria-label={showing}>
          <span className={label}>{showing}</span>
          <div className="u-chips" data-u-density="regular">
            <PickChip selected={!b.templateId} onClick={() => patch({ templateId: undefined })}>
              {t('tpl.all')}
            </PickChip>
            {templates.map((x) => (
              <PickChip key={x.id} selected={b.templateId === x.id} onClick={() => patch({ templateId: x.id })}>
                {x.name}
              </PickChip>
            ))}
          </div>
        </div>
      )}
      {b.tab !== 'routines' && tags.length > 0 && (
        <div role="group" aria-label={t('tags.filter_by')}>
          <span className={label}>{t('tags.filter_by')}</span>
          <TagCombo
            options={tags}
            isOn={(id) => b.tagIds.includes(id)}
            chip={(x) => <TagChip name={x.name} colour={x.colour} pattern={x.pattern} selected={b.tagIds.includes(x.id)} onClick={() => toggle(x.id)} />}
            suggestion={(x) => <TagChip name={x.name} colour={x.colour} pattern={x.pattern} />}
            onPick={toggle}
            placeholder={t('tags.find')}
            fullLabel={t('tags.show_all')}
          />
        </div>
      )}
      <button type="button" className={btnDanger} onClick={onDelete}>
        {t('c.delete')}
      </button>
    </div>
  )
}

function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className={`mx-auto h-4 w-4 ${down ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M8 13V3M4 7l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
