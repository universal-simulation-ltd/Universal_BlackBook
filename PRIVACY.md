# What Universal BlackBook does with your address book

An address book is other people's details, plus whatever you write about them
in Notes. None of them agreed to be in it, so this page is written to be
checked: every claim below names the file in this repository that makes it
true, and you are welcome to go and read it.

The short version: **your book lives on your own device, and works with no
account.** Signing in with your Universal ID (optional) syncs it to every
device you sign in on: it is encrypted on your device first, and its key is
kept with your account — or, if you add a passphrase, with nobody but you, and
then we cannot read it. Or save a backup file yourself, which never reaches
us and is locked with a password unless you choose not to.

---

## Where your book is kept

| What | Where it happens | The code |
|---|---|---|
| Your contacts, tags, notes and to-dos | IndexedDB, storage inside your own browser or the phone app | [`src/lib/store.ts`](src/lib/store.ts) |
| Photos on to-dos, checklist lines, places, notes, people and families | IndexedDB on this device, in a database of their own (`blackbook-photos`); shrunk and re-encoded as they come in, so no location or camera details are kept. They leave the device only with photo sync (below), or in a backup file you save with **Include photos** ticked | [`src/lib/photos.ts`](src/lib/photos.ts) |
| Asking the browser not to evict it | your browser | [`src/lib/persist.ts`](src/lib/persist.ts) |
| The PIN lock | your device; a slow digest of the PIN is stored, never the PIN | [`src/lib/lock.ts`](src/lib/lock.ts) |
| Backup file (save and open) | your device; saving is a file download, or the share sheet on a phone | [`src/lib/backup.ts`](src/lib/backup.ts), [`src/components/BackupSection.tsx`](src/components/BackupSection.tsx) |
| CSV import and export | your device; the export is a file download, or the share sheet on a phone | [`src/lib/csv.ts`](src/lib/csv.ts), [`src/components/ImportExport.tsx`](src/components/ImportExport.tsx) |

Clearing your browser data, or deleting the app, deletes the book on that
device. **Actions ▸ Advanced ▸ Delete all data** does the same on purpose
([`src/components/DeleteAllData.tsx`](src/components/DeleteAllData.tsx)); it
leaves the online copy alone, which has its own delete button (below). A backup
file you saved is yours and is not touched.

⚠️ **The PIN lock is a door, not encryption.** It stops someone who picks up
your phone from browsing your book. It does not encrypt what is stored on the
device, and the app never says that it does.

---

## Your camera and photos

The iPhone, iPad and Android apps open the camera or your photo library only
when you tap the small camera on a to-do, a checklist line, a place or a note,
and only to add the one photo you take or choose. BlackBook keeps its own
smaller copy, on this device, and saves nothing to your photo library. On the
website the same camera opens your browser's file picker. See
[`src/stores/photoStore.ts`](src/stores/photoStore.ts).

---

## Your phone's contacts

The iPhone, iPad and Android apps can read your phone's contacts in two
places, and only when you press the button:

- **From my contacts** fills in a new BlackBook contact from the one person you
  pick.
- **Import my phone contacts** brings in everyone in your phone's contacts (or,
  on iOS, the ones you chose to share with the app), skipping anyone already
  in your book.

Only the name, phone numbers, email addresses, birthday and postal address are
read, and only one of each is kept. The contact's own notes are never
read. **Nothing is ever written back to your contacts**: the Android app asks
for read access only, and the iOS app never calls the methods that change them.
What is read becomes part of the book on your device, and leaves it only
inside the encrypted online copy described below, if you turn that on, or a
backup file you choose to save. See
[`src/lib/deviceContacts.ts`](src/lib/deviceContacts.ts) and
[`scripts/contacts-read-only.mjs`](scripts/contacts-read-only.mjs).

In a browser, Chrome on Android offers the same one-person picker; no browser
can read your whole address book, and the app does not try.

---

## Two ways your book can leave

### 1. "Save my book online" (sync with your Universal ID)

This needs a Universal ID, and starts when you sign in (signing in is how you
ask for your book on every device). It lets a second device, or a new phone,
get your book back. **Online backup ▸ Turn off and delete the online copy**
stops it, and signing in again on that device does not start it again.

- **Encrypted on your device before it is sent.** AES-GCM-256. See
  [`src/lib/vault.ts`](src/lib/vault.ts).
- **Without a passphrase (the default)**, the key is a random one kept in the
  same database row, so signing in is all another device needs. Database rules
  let only your own account read that row, but **UNI·SIM could technically
  read it**, as with most apps that sync.
- **With a passphrase (optional — Online backup ▸ Add a passphrase)**, the key
  is made from a passphrase you choose (PBKDF2-SHA-256, 600,000 rounds) and the
  key is removed from the server. The passphrase is not your account password
  and is never sent to us. **Then we cannot read it**: we hold no key, no copy
  of your passphrase and no way to reset it. That is also why a lost
  passphrase cannot be recovered: the book on your device is still there, but
  the online copy is not readable by anyone. You can remove it again, which
  puts a random key back on the server.
- **What we store**: one row per account in the UNI·SIM platform's database
  (Supabase): the encrypted bytes, the key (only without a passphrase) or the
  salt and round count needed to turn your passphrase back into it, a revision
  number and the time it was saved. See [`src/lib/cloud.ts`](src/lib/cloud.ts).
- **"Remember this device"** keeps the key in the device's own storage in a
  form that can be used but not read back out, so you are not asked for the
  passphrase every time.
- **Turn off and delete the online copy** deletes the row outright. Your book
  stays on your device.

#### Photos in the online copy (photo sync)

For accounts with photo sync turned on (at present one account, by hand:
UNI·SIM adds an account to an allow-list in the database, and nobody else can
upload), photos travel with the online copy. Each photo, together with the
to-do, line, place, note, person or family it belongs to, is encrypted on your device with the
same key as the book (your passphrase's, when you set one) before it leaves,
and is stored as one file named with a random id in a private storage bucket
that only your account can read. We cannot see the pictures or what they
belong to. Deleting a photo, or the thing it is on, deletes its online copy;
**Turn off and delete the online copy** and deleting your Universal ID delete
them all. See [`src/lib/photoSync.ts`](src/lib/photoSync.ts) and
universal-platform migration `0352_blackbook_photo_sync.sql`.

Every other account keeps its photos on the device only, unless you put them in
a backup file (below).

### 2. A backup file you save

**Backup & export ▸ Save a backup** (Tune on the phone, Actions ▸ Advanced on
the website) writes the
whole book (contacts, tags and lists, to-dos, and your Tune this app choices)
into one `.json` file and hands it to you: a download in a browser, the share
sheet on a phone. Where it goes from there is up to you. Nothing is uploaded
to us, and no account is needed.

- **Password by default.** A backup is **Encrypted** unless you pick
  **Plain**. With one, the file is encrypted on your device with AES-256-GCM, under a key made from your
  password (PBKDF2-SHA-256, 600,000 rounds). The password is never stored or
  sent anywhere, so nobody, including us, can open the file without it, and a
  forgotten one cannot be reset. Without a password the file is plain text,
  like a CSV. The file format and the encryption are the suite's shared
  transfer file (`transfer.ts` in `@unisim/sdk`).
- **Opening a file is a copy onto this device.** You choose **Add to what's
  here** or **Replace everything**. Every field in the file is checked before
  it is used ([`src/lib/backup.ts`](src/lib/backup.ts), `parseBackup`).
- **Photos are in it only if you tick Include photos.** They are then encrypted,
  or not, like the rest of the file. Each is checked to be a picture before it
  is kept ([`src/lib/photoBackup.ts`](src/lib/photoBackup.ts)).
- **Your PIN is never in a backup file.** It belongs to the device.

---

## What the app talks to a server for, even when your book doesn't

If you open your browser's Network tab you will see requests, and a privacy
page that pretended otherwise would look like a lie.

- **Signing in.** Only if you choose to. A Universal ID is the suite's shared
  account, and it is what the online copy is kept against. You can delete it
  from inside the app: **Delete my account** in the profile menu. That deletes
  it in every UNI·SIM app, not only this one.
- **"You opened the app".** When you are signed in, the app records one event
  saying the app was opened, so your account's activity page is accurate. It
  holds nothing about your book. See `<UsageTracker />` in
  [`src/App.tsx`](src/App.tsx).
- **"The app was opened today" (website only).** Once a day, the first time
  you open the website (after your first click or key press), it adds one to
  an anonymous count of how often the app is opened. That message holds only
  the app's name and the kind of platform (always "web" here): no ID, no
  account, nothing about your book. A "counted today" mark stays in your
  browser and is never sent; the totals identify nobody and are kept
  indefinitely. See `presence.ts` in `@unisim/sdk`. There is no other usage
  count: the old "this app is in use" signal (a random install ID sent every
  45 seconds) was retired in `@unisim/sdk` 0.187.0.
  **The iPhone, iPad and Android apps don't send this** (see
  [`src/main.tsx`](src/main.tsx)): the App Store and Google Play already count
  how many people have the app.
- **The changelog and update notice**, which is just fetching a list of
  releases.
- **The map, only when you open it.** The Map view draws a map from
  [OpenFreeMap](https://openfreemap.org)'s free tile server
  (`tiles.openfreemap.org`): opening it fetches the map's style, tiles, fonts
  and symbols for the area shown, which tells that server your device's IP
  address and which part of the world is on screen — never who or what is in
  your book. The pins are placed on the device from BlackBook's own town list,
  and nothing is sent about them. Until you open the map, nothing is fetched
  from that server at all.
- **Your location, only if you ask.** With Tune this app ▸ "Fill in my
  current location" on, the device is asked where it is; the nearest town is
  found in BlackBook's own list on the device, and the position is forgotten.
  It is not stored and not sent anywhere. The place lists (GeoNames) are part
  of the app's own files.
- **Place search and "Use where I am", only when you use them.** The location
  boxes (a note's location, a contact's address, a place) can search for a
  place by name or address, and fill in the street you are in. Both ask
  [Photon](https://photon.komoot.io), komoot's free search over OpenStreetMap
  (`photon.komoot.io`): a search sends the words you typed; "Use where I am"
  asks the device where it is (precisely, this once) and sends that position.
  Either way Photon sees your device's IP address, but nothing about who or
  what is in your book, and BlackBook stores no coordinates: only the address
  you keep. The town, county and country still come from BlackBook's own list
  on the device. Until you search or tap the button, nothing is sent.

**There is no third-party analytics, no tracking pixel, and no advertising
script.** The website's security policy ([`public/_headers`](public/_headers))
only lets the page run scripts from our own domain and Google's sign-in
button, so even an analytics script added in front of the site would be
refused.

---

## How to prove it to yourself in about a minute

1. Open [the app](https://opensource.unisim.co.uk/blackbook/), then open your
   browser's developer tools (F12) on the **Network** tab.
2. Add a contact, write a note, filter, export a CSV, save a backup.
3. Watch the list. Your book is never in it.

Or, more conclusively: **turn off your Wi-Fi and use the app anyway.** It keeps
working, because the book was never anywhere else.

---

## If you find this page is wrong

That is worth more to us than it costs. Open an issue on
[the repository](https://github.com/universal-simulation-ltd/Universal_BlackBook/issues).
A claim nobody can correct isn't a guarantee either.
