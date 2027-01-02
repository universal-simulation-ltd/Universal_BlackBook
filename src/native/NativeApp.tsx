// NativeApp.tsx — the phone app's own screens (shell.ts says when). Lazy-loaded
// by App.tsx, so the website never downloads it.
//
// A bar at the top with the book's name, a tab bar at the foot — Contacts, then
// Lists and To-do when Tune this app turns them on, then Tune — and everything
// else as PAGES that come in from the side (a contact, the form, the panels,
// About, the knowledge base) or BOTTOM SHEETS (choices and confirmations). No
// navbar, suite switcher, Actions menu, changelog or "More from UNI·SIM": the
// app stands alone (store-listings §7–§8), with its credit at the foot of Tune
// and About. Sign-in stays — BlackBook is for the same book on several
// devices — but only at the feature that needs it, Tune ▸ Online backup.
//
// ⚠️ THE PAGE ITSELF SCROLLS, not an inner box: the SDK's pull-down search
// (SearchDrawer → PullDrawer) measures against the window and finds this
// `<header>` as the bar it sits under. So the bars are `position: fixed` and
// `.bb-main` pads under them, as in Universal Jukebox.
//
// Double-tap a tab to make it the one the app opens on (the suite rule, the
// same stored default as the website's tabs); Tune ▸ Reset to defaults
// clears it.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { TABS, TAB_SWITCH, withShownOrder } from '../lib/tabs'
import { requestSearch, toggleTabInOrder, useDefaultView, useLanguage, useTabReorder, useTwoStepDue, useUniversal, useUser, WelcomeCard, isFirstLaunch } from '@unisim/sdk'
import { availableTabs, LockLink, SyncStatus, useContactPicker, type Tab } from '../appParts'
import { CloudPanel } from '../components/CloudPanel'
import { ContactForm } from '../components/ContactForm'
import { ContactList } from '../components/ContactList'
import { ContactView } from '../components/ContactView'
import { HeldBook } from '../components/HeldBook'
import { FamilyLayer } from '../components/Families'
import { DeleteAllData } from '../components/DeleteAllData'
import { ImportExport } from '../components/ImportExport'
import { ImportPanel } from '../components/ImportPanel'
import { ListsView } from '../components/ListsView'
import { LockPanel } from '../components/Lock'
import { SearchDrawer } from '../components/SearchDrawer'
import { useFollowDefaultTab } from '../components/tuneLook'
import { TagManager } from '../components/TagManager'
import { TodoView } from '../components/TodoView'
import { NotesView } from '../components/NotesView'
import { useBookStore } from '../stores/bookStore'
import { useTodoStore } from '../stores/todoStore'
import { usePlaceStore } from '../stores/placeStore'
import { PlacesView } from '../components/PlacesView'
import { RoutinesView } from '../components/RoutinesView'
import { useRoutineStore } from '../stores/routineStore'
import { barOrder, fromBar, type NavButton } from '../lib/navButtons'
import { NavGlyph, navName, NavView, useNavButton } from '../components/navButton'
import { useNoteStore } from '../stores/noteStore'
import { useGoTab, useSearchReset } from '../stores/searchStore'
import { usePanelStore } from '../stores/panelStore'
import { useSettingsStore } from '../stores/settingsStore'
import { AboutContent } from './AboutScreen'
import { ContactActions } from './ContactActions'
import { useT, type Key } from '../i18n'
import { IconBin, IconBook, IconContactsBook, IconFile, IconLists, IconNote, IconPerson, IconPlace, IconPlus, IconRoutine, IconTodo, IconTune, Ribbon } from './icons'
import { PhoneKitContext, type PhoneKit } from './kit'
import { ArticleBody, KnowledgeList, useArticles } from './KnowledgeScreen'
import { Page, Sheet, SheetRow } from './layers'
import { useNativeNav } from './nav'
import { SignInContent } from './SignInScreen'
import { BookTitle } from './Account'
import { PhoneLinkified } from './PhoneLinks'
import { APP_LANGUAGES, TuneContent, TuneSubPage, useChooseLanguage } from './TuneScreen'
import { phoneScreens } from './shell'
import appIcon from './app-icon.png'
import { DueReminders, useAllReminders } from '../components/Reminders'
import { UndoBar, useUndo } from '../components/SwipeActions'
import { NoteLayers } from '../components/NoteView'
import { TemplateManager } from '../components/TemplateManager'
import { onNotificationTap, scheduleReminders } from './notify'
import { todoDigests } from '../lib/todoDigest'
import { birthdayAlerts } from '../lib/birthdayAlerts'
import './native.css'

// ⚠️ The browser must not put the page's scroll back on a history step: the
// app does it. A note's page pins the body (lib/scrollLock.ts), so the window
// reads 0 at the moment the kit pushes the page's history entry, and the list's
// entry was saved at 0. Going back, scrollLock put the list back where it was,
// then the browser's own restore, which lands after popstate, put it at the
// top (James, 2026-12-17: "when opening a card and then swiping right to go
// back, don't go back to the top of that list"). Phone screens only (this file):
// the kit's history entries are the only ones they make.
if (typeof history !== 'undefined') history.scrollRestoration = 'manual'

// The map (and MapLibre with it) loads only when it is opened.
const MapView = lazy(() => import('../components/MapView').then((m) => ({ default: m.MapView })))

type PhoneTab = Tab | 'tune'
const isTab = (x: string): x is Tab => (TABS as readonly string[]).includes(x)

const TAB_LABEL: Record<PhoneTab, Key> = { contacts: 'tab_contacts', places: 'tab_places', lists: 'tab_lists', todos: 'tab_todos', notes: 'tab_notes', routines: 'tab_routines', tune: 'tab_tune' }
const TAB_ICON: Record<PhoneTab, () => JSX.Element> = { contacts: IconBook, places: IconPlace, lists: IconLists, todos: IconTodo, notes: IconNote, routines: IconRoutine, tune: IconTune }

function SignInPage({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <Page title={t('signin_title')} onBack={onClose} backLabel={t('online_backup')}>
      <SignInContent onDone={onClose} />
    </Page>
  )
}

export default function NativeApp({ openCloud }: { openCloud: () => void }) {
  const t = useT()
  const kit = useMemo<PhoneKit>(
    () => ({ Page, Sheet, SignIn: SignInPage, ContactActions, Linkified: PhoneLinkified, t: (key, vars) => t(key as Key, vars) }),
    [t],
  )

  const loaded = useBookStore((s) => s.loaded)
  const viewing = useBookStore((s) => s.viewing)
  const editing = useBookStore((s) => s.editing)
  const newContact = useBookStore((s) => s.newContact)
  const notice = useBookStore((s) => s.notice)
  const setNotice = useBookStore((s) => s.setNotice)
  const panel = usePanelStore((s) => s.panel)
  const openPanel = usePanelStore((s) => s.open)
  const closePanel = usePanelStore((s) => s.close)
  const emailLists = useSettingsStore((s) => s.emailLists)
  const todosOn = useSettingsStore((s) => s.todos)
  const notesOn = useSettingsStore((s) => s.notes)
  const contactsOn = useSettingsStore((s) => s.contacts)
  const placesOn = useSettingsStore((s) => s.places)
  const routinesOn = useSettingsStore((s) => s.routines)
  const tuning = useSettingsStore((s) => s.tune !== null)
  const tuneFocus = useSettingsStore((s) => s.tune?.focus ?? null)
  const closeTune = useSettingsStore((s) => s.closeTune)
  const reopenParked = useBookStore((s) => s.reopenParked)
  const nav = useNativeNav()

  const tabDefault = useDefaultView<Tab>('tab', 'contacts', { views: ['contacts', 'places', 'lists', 'todos', 'notes', 'routines'] })
  const [tab, setTab] = useState<PhoneTab>(tabDefault.defaultView)
  // Follows the default when it arrives from another device after start-up
  // (components/tuneLook.ts), until a tab is tapped.
  const pickedTab = useFollowDefaultTab(tabDefault.defaultView, setTab)
  // Your own buttons (lib/navButtons.ts): one on show opens its tab its own way.
  const own = useNavButton()
  const openOwn = own.open
  // A tab asked for from inside another (components/Elsewhere: a to-do found
  // from the Notes tab opens on To-do).
  const goN = useGoTab((s) => s.n)
  useEffect(() => {
    const want = useGoTab.getState().tab
    if (!goN || !want) return
    pickedTab()
    openOwn(null)
    setTab(want)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request moves the tab
  }, [goN])
  const tabOrder = useSettingsStore((s) => s.tabOrder)
  const setSettings = useSettingsStore((s) => s.set)
  const shownTabs = availableTabs(emailLists, todosOn, notesOn, tabOrder, contactsOn, placesOn, routinesOn)
  // Hold a tab and drag it (James, 2026-10-25). While one is held the bar
  // shows the order it would drop into; Tune stays last. A tab that Tune can
  // switch off can also be dropped on the bin that rises above the bar, which
  // switches it off (James, 2026-10-26, a suite rule), with Undo. The gesture
  // is the SDK phone kit's useTabReorder (moved there from here, 0.229.0).
  // A binned tab goes where the eye in Tune ▸ Tab order puts a hidden one, the
  // bottom of the Hidden group (2026-11-20), and Undo puts the order back too.
  const beforeBin = useRef<Tab[] | null>(null)
  // One of your own goes for good, with the same Undo.
  const beforeOwn = useRef<NavButton[]>([])
  const binned = useUndo<{ id: string; name: string }>(async ({ id }) =>
    setSettings(isTab(id) ? { [TAB_SWITCH[id]]: true, ...(beforeBin.current && { tabOrder: beforeBin.current }) } : { navButtons: beforeOwn.current }),
  )
  const reorder = useTabReorder<string>({
    tabs: barOrder(shownTabs, own.buttons),
    onReorder: (order) => {
      const next = fromBar(order, own.buttons)
      setSettings({ tabOrder: withShownOrder(tabOrder, next.tabs), ...(own.buttons.length > 0 && { navButtons: next.buttons }) })
    },
    onBin: (x) => {
      const mine = own.buttons.find((b) => b.id === x)
      if (mine) {
        beforeOwn.current = own.buttons
        setSettings({ navButtons: own.buttons.filter((b) => b !== mine) })
        binned.deleted({ id: x, name: navName(t, mine) })
        return
      }
      if (!isTab(x)) return
      beforeBin.current = tabOrder
      setSettings({ [TAB_SWITCH[x]]: false, tabOrder: toggleTabInOrder(tabOrder, x, true, (y) => !shownTabs.includes(y)) })
      binned.deleted({ id: x, name: t(TAB_LABEL[x]) })
    },
  })
  const tabs: string[] = [...reorder.order, 'tune']
  // A tab whose switch has since gone off opens on the first one shown
  // (Contacts, unless that is hidden too).
  // One of your own opens its tab even while that tab is hidden.
  const current: PhoneTab = own.active ? own.active.tab : tabs.includes(tab) ? tab : (shownTabs[0] ?? 'tune')
  /** The bar's lit button. */
  const lit = own.active?.id ?? current
  const { canPick, picking, pick } = useContactPicker()
  const newList = useBookStore((s) => s.newList)
  const editTodo = useTodoStore((s) => s.edit)
  // A new place opens on its page, as a new person does (2026-11-20).
  const createPlace = usePlaceStore((s) => s.create)
  const newNote = useNoteStore((s) => s.newNote)
  const editRoutine = useRoutineStore((s) => s.edit)
  const routinesView = useRoutineStore((s) => s.view)
  // The top bar's + (James, 2026-10-23): on Contacts it opens a sheet of the
  // ways to add somebody, so "From my contacts" is no longer a button of its
  // own on the page; on Lists and To-do there is one way, so + just does it.
  const [adding, setAdding] = useState(false)
  const articles = useArticles()

  // Reminders → the phone's own notifications (native/notify.ts): rebuilt a
  // moment after any change, and again whenever the app comes to the front.
  const reminders = useAllReminders()
  const notifyDetails = useSettingsStore((s) => s.notifyDetails)
  // And the daily to-do notification, when it is on (lib/todoDigest.ts).
  const todoDigest = useSettingsStore((s) => s.todoDigest && s.todos)
  const todoDigestAt = useSettingsStore((s) => s.todoDigestAt)
  const allTodos = useTodoStore((s) => s.todos)
  const birthdayNotify = useSettingsStore((s) => s.birthdayNotify)
  const birthdayNotifyAt = useSettingsStore((s) => s.birthdayNotifyAt)
  const allContacts = useBookStore((s) => s.contacts)
  useEffect(() => {
    const run = () =>
      void scheduleReminders(
        reminders,
        notifyDetails,
        t,
        todoDigest ? todoDigests(allTodos, new Date(), todoDigestAt) : [],
        birthdayNotify ? birthdayAlerts(allContacts, new Date(), birthdayNotifyAt, t('c.unnamed')) : [],
      )
    const timer = window.setTimeout(run, 800)
    const onVisible = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reminders, notifyDetails, t, todoDigest, todoDigestAt, allTodos, birthdayNotify, birthdayNotifyAt, allContacts])
  const viewContact = useBookStore((s) => s.view)
  const openNote = useNoteStore((s) => s.view)
  useEffect(
    () => onNotificationTap((kind, id) => (kind === 'todos' || kind === 'contacts' ? (openOwn(null), setTab(kind)) : kind === 'contact' ? viewContact(id) : openNote(id))),
    [viewContact, openNote, openOwn],
  )

  // Every tab opens at its top, and with its search empty (searchStore).
  const lastTab = useRef(lit)
  useEffect(() => {
    if (lastTab.current !== lit) {
      window.scrollTo(0, 0)
      useSearchReset.getState().clearAll()
    }
    lastTab.current = lit
  }, [lit])

  const tapTab = (target: string) => {
    pickedTab()
    const double = isTab(target) && tabDefault.tap(target)
    if (target === lit) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      // Contacts tapped while on it opens the search, keyboard up (Jukebox's
      // tab tap); the second tap of a double tap shuts it again. Sent inside
      // the tap, which iOS needs to raise the keyboard.
      if (target !== 'tune') requestSearch(!double)
    }
    if (isTab(target) || target === 'tune') {
      openOwn(null)
      setTab(target)
    } else openOwn(target)
  }

  const article = nav.article ? articles?.find((a) => a.id === nav.article) : undefined

  return (
    <PhoneKitContext.Provider value={kit}>
      <div className="bb-app">
        <header className="bb-top">
          <div className="bb-topbar">
            <span className="bb-brand">
              <Ribbon />
              {/* Signed in, the book is named after its owner — the only sign
                  of the account up here, in place of a profile button. Hold
                  it to choose "Your Book" instead. */}
              <BookTitle />
            </span>
            {current === 'contacts' && (
              <button type="button" className="bb-iconbtn" aria-label={t('add_contact')} aria-haspopup="dialog" onClick={() => setAdding(true)}>
                <IconPlus />
              </button>
            )}
            {current === 'places' && (
              <button type="button" className="bb-iconbtn" aria-label={t('add_place')} onClick={() => void createPlace()}>
                <IconPlus />
              </button>
            )}
            {current === 'lists' && (
              <button type="button" className="bb-iconbtn" aria-label={t('add_list')} onClick={() => newList()}>
                <IconPlus />
              </button>
            )}
            {current === 'todos' && (
              <button type="button" className="bb-iconbtn" aria-label={t('add_todo')} onClick={() => editTodo('new')}>
                <IconPlus />
              </button>
            )}
            {current === 'routines' && routinesView !== 'dinners' && (
              <button type="button" className="bb-iconbtn" aria-label={t('add_routine')} onClick={() => editRoutine('new', routinesView === 'schedule' ? 'week' : 'day')}>
                <IconPlus />
              </button>
            )}
            {current === 'notes' && (
              <button type="button" className="bb-iconbtn" aria-label={t('add_note')} onClick={() => newNote()}>
                <IconPlus />
              </button>
            )}
          </div>
        </header>

        <main className="bb-main">
          <HeldBook className="mb-4" />
          {notice && (
            <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-orange-900/60 bg-orange-950/30 px-4 py-3 text-sm text-orange-200">
              <p>{notice}</p>
              <button type="button" onClick={() => setNotice(null)} className="shrink-0 font-semibold" aria-label={t('dismiss')}>
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                  <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}

          <DueReminders />

          {/* Hidden with a class, not unmounted, while another tab shows, so
              the search, the Filters and the list are as they were left. */}
          <div className={current === 'contacts' ? undefined : 'hidden'}>
            <h1 className="bb-h1">{t('tab_contacts')}</h1>
            <div className="mb-4 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <LockLink onClick={() => openPanel('lock')} />
              <SyncStatus onOpen={openCloud} />
            </div>
            {picking && <p className="-mt-2 mb-4 text-xs text-slate-500">{t('picking_hint')}</p>}
            {/* ⚠️ The list must stay the drawer's NEXT sibling: it measures it to
                hold the list still on screen as it folds itself away. */}
            <SearchDrawer onContacts={current === 'contacts'} />
            {loaded && <ContactList onImport={() => openPanel('import')} />}
          </div>

          {/* The view goes with the button that opened it, so each opens afresh. */}
          <NavView.Provider value={own.view}>
            {current === 'places' && <PlacesView key={own.viewKey} />}
            {current === 'lists' && loaded && <ListsView />}
            {current === 'todos' && <TodoView key={own.viewKey} />}
            {current === 'notes' && <NotesView key={own.viewKey} />}
            {current === 'routines' && <RoutinesView key={own.viewKey} />}
          </NavView.Provider>
          {current === 'tune' && (
            <>
              <h1 className="bb-h1">{t('tab_tune_title')}</h1>
              <TuneContent />
            </>
          )}
        </main>

        {reorder.showBin && (
          <div ref={reorder.binRef} className={`bb-tabbin${reorder.overBin ? ' hot' : ''}`} aria-hidden>
            <IconBin />
            <span>{t(reorder.overBin ? 'tab_bin_drop' : 'tab_bin_hint')}</span>
          </div>
        )}
        {binned.item && (
          <UndoBar
            title=""
            text={isTab(binned.item.id) ? t('tab_binned', { tab: binned.item.name }) : t('nav.deleted', { name: binned.item.name })}
            undo={binned}
          />
        )}

        <nav ref={reorder.barRef} className="bb-tabs" data-many={tabs.length > 7 || undefined} aria-label={t('tabs_label')}>
          {tabs.map((target) => {
            const mine = own.buttons.find((b) => b.id === target)
            const Icon = TAB_ICON[target as PhoneTab]
            const props = isTab(target) ? tabDefault.buttonProps(target, t(TAB_LABEL[target])) : {}
            return (
              <button
                key={target}
                type="button"
                data-tab={target}
                className={`bb-tab${reorder.dragging === target ? ' lifted' : ''}`}
                aria-current={lit === target ? 'page' : undefined}
                {...props}
                {...(target === 'tune' ? {} : reorder.tabProps(target))}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => tapTab(target)}
              >
                {mine ? <NavGlyph icon={mine.icon} /> : <Icon />}
                <span>{mine ? navName(t, mine) : t(TAB_LABEL[target as PhoneTab])}</span>
                {target !== 'tune' && tabs.length > 2 && tabDefault.defaultView === target && <i className="bb-default" aria-hidden />}
              </button>
            )
          })}
        </nav>

        {/* The pages, in the order they stack. The contact's page is under its
            form, so saving or backing out of the form lands on the person. */}
        <FamilyLayer />
        {viewing && <ContactView key={`view-${viewing}`} id={viewing} />}
        {editing && <ContactForm key={`form-${editing}`} id={editing} />}
        <NoteLayers />
        {panel === 'tags' && <TagManager onClose={closePanel} />}
        {panel === 'templates' && <TemplateManager onClose={closePanel} />}
        {panel === 'map' && (
          <Suspense fallback={null}>
            <MapView onClose={closePanel} />
          </Suspense>
        )}
        {panel === 'import' && <ImportPanel onClose={closePanel} />}
        {panel === 'io' && <ImportExport part="export" onClose={closePanel} />}
        {panel === 'cloud' && <CloudPanel onClose={closePanel} />}
        {panel === 'lock' && <LockPanel onClose={closePanel} />}
        {panel === 'wipe' && <DeleteAllData onClose={closePanel} />}
        {tuning && (
          // "Customise fields" from the contact form: Tune this app over it,
          // and back to the form (with the new fields) on the way out.
          tuneFocus ? (
            // Straight onto the editor asked for: the form's fields, or the
            // matrix's names from the To-do tab.
            <TuneSubPage
              which={tuneFocus === 'fields' ? 'form' : 'matrix'}
              backLabel={tuneFocus === 'fields' ? t('back_to_form') : t('tab_todos')}
              onBack={() => {
                closeTune()
                if (tuneFocus === 'fields') reopenParked()
              }}
            />
          ) : (
          <Page
            title={t('tab_tune_title')}
            backLabel={t('back_to_form')}
            onBack={() => {
              closeTune()
              reopenParked()
            }}
          >
            <TuneContent />
          </Page>
          )
        )}
        {nav.about && (
          <Page title={t('about_title')} backLabel={t('tab_tune')} onBack={() => nav.setAbout(false)}>
            <AboutContent />
          </Page>
        )}
        {nav.kb && (
          <Page title={t('kb_title')} backLabel={t('tab_tune')} onBack={() => nav.setKb(false)}>
            <KnowledgeList articles={articles} onOpen={(id) => nav.setArticle(id)} />
          </Page>
        )}
        {nav.kb && article && (
          <Page title={article.title} backLabel={t('kb_short')} onBack={() => nav.setArticle(null)}>
            <ArticleBody article={article} />
          </Page>
        )}
        {adding && (
          <Sheet title={t('add_contact')} onClose={() => setAdding(false)}>
            <SheetRow
              icon={<IconPerson />}
              onClick={() => {
                setAdding(false)
                void newContact()
              }}
            >
              {t('add_new_contact')}
            </SheetRow>
            {canPick && (
              <SheetRow
                icon={<IconContactsBook />}
                onClick={() => {
                  setAdding(false)
                  pick()
                }}
              >
                {t('from_my_contacts')}
              </SheetRow>
            )}
            <SheetRow
              icon={<IconFile />}
              onClick={() => {
                setAdding(false)
                openPanel('import')
              }}
            >
              {t('add_from_file')}
            </SheetRow>
          </Sheet>
        )}
        <Toast />
        <Welcome />
      </div>
    </PhoneKitContext.Provider>
  )
}

/**
 * The one-time welcome on a fresh install (SDK WelcomeCard, James 2026-12-18):
 * the book's own icon, what it keeps, and its languages (Tune's list and
 * Tune's way of choosing, so the two agree). Phone screens only: `phoneScreens()`
 * is the app, and `?app` in `npm run dev`; never the website. The store
 * captures seed storage before the app loads, so they are not a fresh install.
 *
 * The PIN lock needs no hold: App.tsx shows LockScreen instead of this whole
 * file. Held back while a two-step code is owed (the SDK's TwoStepPrompt is
 * up) and while a panel (the online copy after a sign-in, Lock, Import…) is
 * open; it shows once they have gone.
 */
function Welcome() {
  const t = useT()
  const { supabase } = useUniversal()
  const { user } = useUser()
  const userId = user?.id ?? null
  const twoStep = useTwoStepDue(supabase, userId)
  const panel = usePanelStore((s) => s.panel)
  const { language } = useLanguage()
  const choose = useChooseLanguage()
  // The second card (SDK 0.326.0, James 2026-12-26): which tabs go on the bar.
  // A fresh install only; someone updating keeps the bar they made. Each
  // choice is the tab's own switch (TAB_SWITCH), so Tune's eyes agree with it.
  const chooseTabs = (ids: string[]) => {
    const on = TABS.filter((x) => ids.includes(x))
    const off = TABS.filter((x) => !ids.includes(x))
    useSettingsStore.getState().set({
      ...Object.fromEntries(TABS.map((x) => [TAB_SWITCH[x], on.includes(x)])),
      tabOrder: [...on, ...off],
    })
    const first = on[0]
    if (first) useGoTab.getState().go(first)
  }
  return (
    <WelcomeCard
      tabs={isFirstLaunch() ? {
        options: TABS.map((id) => { const Icon = TAB_ICON[id]; return { id, label: t(TAB_LABEL[id]), icon: <Icon /> } }),
        onChoose: chooseTabs,
        tune: t('tab_tune_title'),
      } : null}
      icon={appIcon}
      title={t('welcome_title')}
      body={t('welcome_body')}
      // The ribbon's reds (scripts/app-icon.mjs): white text 8.87:1 and 7.50:1.
      colors={['#8f1d22', '#a51d24']}
      languages={APP_LANGUAGES}
      language={language}
      onLanguage={choose}
      enabled={phoneScreens()}
      signOff
      blocked={(userId !== null && twoStep !== 'clear') || panel !== null}
    />
  )
}

function Toast() {
  const toast = useNativeNav((s) => s.toast)
  const say = useNativeNav((s) => s.say)
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => say(null), 2800)
    return () => window.clearTimeout(id)
  }, [toast, say])
  if (!toast) return null
  return (
    <div role="status" className="bb-toast" onClick={() => say(null)}>
      {toast}
    </div>
  )
}
