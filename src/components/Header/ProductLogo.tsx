// GENERATED FILE — do not edit by hand.
// Source: backoffice/universal-platform/scripts/app-marks/marks.mjs
// Regenerate: node scripts/app-marks/build.mjs (from backoffice/universal-platform)
// Icon: Universal BlackBook's own icon (published beyond the web) — own-icons/blackbook.svg
//
// Icon-only by design: the SDK's UniversalAppsNavBar renders the product name
// from its catalogue beside this slot, so a wordmark here would print it twice.
// Static markup from the generator, never user input, hence the innerHTML.

const ICON = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1024 1024\" width=\"24\" height=\"24\" aria-hidden=\"true\"><defs><clipPath id=\"uam-nav-blackbook-tile\"><rect width=\"1024\" height=\"1024\" rx=\"224\"/></clipPath></defs><g clip-path=\"url(#uam-nav-blackbook-tile)\"><defs>\n    <linearGradient id=\"uam-nav-blackbook-ground\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#f7efe1\"/><stop offset=\"1\" stop-color=\"#e3d5bb\"/></linearGradient>\n    <linearGradient id=\"uam-nav-blackbook-cover\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#34302c\"/><stop offset=\"0.55\" stop-color=\"#1a1715\"/><stop offset=\"1\" stop-color=\"#0c0a09\"/></linearGradient>\n    <linearGradient id=\"uam-nav-blackbook-ribbon\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8f1d22\"/><stop offset=\"0.25\" stop-color=\"#c0262d\"/><stop offset=\"1\" stop-color=\"#a51d24\"/></linearGradient>\n    <linearGradient id=\"uam-nav-blackbook-orange\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fe8c01\"/><stop offset=\"1\" stop-color=\"#e05504\"/></linearGradient>\n  </defs>\n  <rect x=\"-340\" y=\"-340\" width=\"1704\" height=\"1704\" fill=\"url(#uam-nav-blackbook-ground)\"/>\n  \n    <!-- shadow -->\n    <rect x=\"300\" y=\"170\" width=\"460\" height=\"680\" rx=\"44\" fill=\"#3b2a16\" fill-opacity=\"0.22\" transform=\"translate(16 22)\"/>\n    <!-- the pages, showing at the fore-edge and the foot -->\n    <rect x=\"292\" y=\"168\" width=\"468\" height=\"682\" rx=\"40\" fill=\"#f4ecdc\"/>\n    <path d=\"M744 214v596M732 214v596M720 214v596\" stroke=\"#d9cbb1\" stroke-width=\"5\"/>\n    <!-- the cover -->\n    <rect x=\"270\" y=\"150\" width=\"466\" height=\"690\" rx=\"44\" fill=\"url(#uam-nav-blackbook-cover)\"/>\n    <rect x=\"270\" y=\"150\" width=\"70\" height=\"690\" rx=\"34\" fill=\"#000\" fill-opacity=\"0.32\"/>\n    <path d=\"M340 150v690\" stroke=\"#000\" stroke-opacity=\"0.45\" stroke-width=\"6\"/>\n    <rect x=\"276\" y=\"156\" width=\"454\" height=\"678\" rx=\"40\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\"0.07\" stroke-width=\"5\"/>\n    <!-- the ribbon, out of the foot -->\n    <path d=\"M430 800h64v168l-32-30-32 30z\" fill=\"url(#uam-nav-blackbook-ribbon)\"/>\n    <!-- the elastic band, in UNI·SIM orange -->\n    <rect x=\"642\" y=\"138\" width=\"34\" height=\"714\" rx=\"12\" fill=\"url(#uam-nav-blackbook-orange)\"/>\n    <rect x=\"642\" y=\"138\" width=\"10\" height=\"714\" rx=\"5\" fill=\"#fff\" fill-opacity=\"0.18\"/></g></svg>"

export default function ProductLogo() {
  return (
    <span
      className="uam-host-blackbook inline-flex h-6 w-6 shrink-0 items-center justify-center"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICON }}
    />
  )
}
