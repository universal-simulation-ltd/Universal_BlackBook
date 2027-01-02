// Practice mode (SDK 0.274.0+): must run before anything reads storage.
import '@unisim/sdk/practice-boot'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { UniversalProvider, installBoxStyles, installButtonStyles, installFieldStyles, installTabStyles } from '@unisim/sdk'
import { installAndroidBack } from './native/androidBack'
import App from './App'
import { useLockStore } from './stores/lockStore'
import './index.css'
import { installThemeColour } from '@unisim/sdk'

// `product` must exist in THREE places before this ships, or every
// usage_events insert fails silently for signed-in visitors only (the
// Converter/USB bug — events unrecoverable, found months later):
//   1. the Postgres `product_code` enum   (universal-platform migration 0123)
//   2. the SDK's `ProductCode` union      (packages/sdk/src/types.ts)
//   3. `SuiteProductId` + the catalogue   (packages/sdk/src/SuiteSwitcher.tsx)
// Never `as unknown as ProductCode` — if the type fights you, the enum is
// missing a value and the fix is a migration, not a cast.
//
// BlackBook needs the signed-in session for a second reason the other apps do
// not: the encrypted-vault feature reads and writes `public.blackbook_vaults`
// through this same client, and RLS there is `auth.uid()`.
//
// ⚠️ Which is exactly why `cookieDomain` has to come off in the native build.
// Vite `--mode desktop` is the Capacitor (iOS) bundle; it loads from
// `capacitor://localhost`, where a cookie scoped to `.unisim.co.uk` is a
// cross-domain cookie the WebView simply refuses to store. The SDK's session
// storage IS that cookie whenever cookieDomain is set, so sign-in would appear
// to succeed and then evaporate on the next read — no session, no `auth.uid()`,
// and the vault unreachable, with no error anywhere saying why. Left undefined,
// supabase-js falls back to localStorage, which the container has. The hosted
// web build is untouched and still rides the shared SSO cookie.
const isDesktop = import.meta.env.MODE === 'desktop'

// The SDK's anonymous daily open count (0.187.0: once a day, only the product
// and the kind of device, no identifier). The website keeps it; the phone app
// does not send it at all. Both checks, so a phone build made the wrong way
// still stays quiet.
const isPhoneApp = isDesktop || Capacitor.isNativePlatform()

const universalConfig = {
  supabaseUrl: import.meta.env.VITE_PLATFORM_SUPABASE_URL || 'https://rygfxgalojojppxmhddo.supabase.co',
  supabaseAnonKey:
    import.meta.env.VITE_PLATFORM_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5Z2Z4Z2Fsb2pvanBweG1oZGRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTY4MjUsImV4cCI6MjA5NDMzMjgyNX0.hLy_vt9vY_rdPKF3nL32yAuMCD604E3CH5VM7D7CaNE',
  product: 'blackbook' as const,
  cookieDomain: !isDesktop && import.meta.env.PROD ? '.unisim.co.uk' : undefined,
  openCount: !isPhoneApp,
  // The SDK's free Universal ID card after two minutes: the website only, and not on the
  // PIN screen.
  guestPrompt: () => !isPhoneApp && ['off', 'open'].includes(useLockStore.getState().status),
  // Sign in stays a row in the Actions menu for a guest, although the navbar
  // keeps the account in Tune (`accountInTune`, SDK 0.241.0). An account is
  // what brings the online copy to every device (James, 2026-11-22:
  // "Blackbook is one of the ones that SHOULD have sign in directly in the
  // actions dropdown").
  signInInMenu: true,
}

// The suite's key buttons and tray tabs, as class strings (components/ui.tsx,
// App.tsx's tab bar). The website wears them; the phone app keeps its own.
installButtonStyles()
installFieldStyles()
installTabStyles()
// The suite's box marks (BRANDING.md → Boxes), also as class strings
// (components/ui.tsx: orbitRow, orbitCard, emptyBox; the Key boxes in place).
// The sheet goes in once; only the website's classes use it.
installBoxStyles()

// The suite theme colour, chosen in the Hub (SDK 0.270.0,
// Docs_UNI_SIM/theme-colour-plan.md). The phone's red is Tailwind's orange
// scale remapped in index.css (reversed in Light, where the book is paper), so
// the theme takes the same steps: 400 is accent text, 600 a filled button.
installThemeColour((c) => {
  const s = c.scale
  return `
html.bb-phone:not(.dark) {
  --color-orange-50: ${s[950]}; --color-orange-100: ${s[900]}; --color-orange-200: ${s[800]}; --color-orange-300: ${s[800]};
  --color-orange-400: ${c.ink}; --color-orange-500: ${s[600]}; --color-orange-600: ${c.fill}; --color-orange-700: ${s[800]};
  --color-orange-800: ${s[100]}; --color-orange-900: ${s[200]}; --color-orange-950: ${s[50]};
}
html.bb-phone.dark {
  --color-orange-50: ${s[50]}; --color-orange-100: ${s[100]}; --color-orange-200: ${s[200]}; --color-orange-300: ${s[300]};
  --color-orange-400: ${c.inkDark}; --color-orange-500: ${s[500]}; --color-orange-600: ${c.fill}; --color-orange-700: ${s[800]};
  --color-orange-800: ${s[900]}; --color-orange-900: ${s[900]}; --color-orange-950: ${s[950]};
}`
  // The home-screen icon too (iOS): AppIcon-red … AppIcon-pink from
  // scripts/app-icon.mjs; "each app's own" puts the black book on cream back.
}, { appIcon: true })

installAndroidBack()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UniversalProvider config={universalConfig}>
      <App />
    </UniversalProvider>
  </React.StrictMode>,
)
