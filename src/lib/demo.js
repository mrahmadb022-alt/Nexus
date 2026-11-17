// Public demo mode. Built with VITE_DEMO_MODE=1 (npm run build:demo) for the interactive demo that
// the iDesign showcase embeds. In demo mode:
//  - everything a visitor changes lives in sessionStorage (gone when the tab closes), never on a server;
//  - links that would leave the page (WhatsApp, phone calls, Google Calendar) are switched off;
//  - a small bar shows "Demo, sample data", a Client/Owner switch and "Reset demo";
//  - when framed, downloads and printing (blocked by the host's sandbox) explain themselves instead.
// Without the flag the app behaves exactly as before.

export const IS_DEMO = import.meta.env?.VITE_DEMO_MODE === '1'

export const LANGS = ['en', 'he', 'ar']

/** The `?lang=` query parameter when it is one of the supported languages, else null. */
export function langFromSearch(search) {
  try {
    const v = new URLSearchParams(search ?? '').get('lang')
    return LANGS.includes(v) ? v : null
  } catch {
    return null
  }
}

/** Where the app keeps its data: per-tab sessionStorage in demo mode, localStorage otherwise. */
export function appStorage(demo = IS_DEMO) {
  try {
    return (demo ? globalThis.sessionStorage : globalThis.localStorage) ?? null
  } catch {
    return null
  }
}

/** True when running inside an iframe (or when the check itself is blocked). */
export function isFramed() {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

export const NOTICE_EVENT = 'nexus-demo-notice'

/** Ask the demo bar to show a short explanation ('outbound' | 'download' | 'print'). */
export function demoNotice(kind) {
  window.dispatchEvent(new CustomEvent(NOTICE_EVENT, { detail: kind }))
}

/**
 * Props for a link that would leave the app. In demo mode the real address is never rendered:
 * the link points to "#" and the demo bar explains why nothing happens when it is clicked.
 */
export function outboundLink(href, kind = 'outbound', demo = IS_DEMO) {
  return demo ? { href: '#', 'data-demo-outbound': kind } : { href }
}
