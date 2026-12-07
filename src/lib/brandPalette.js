// A full app palette from a business's three brand colors (background, primary, text). The preset
// themes in index.css define ~45 color tokens each; a business file only gives three, so the rest
// are mixed from them: surfaces step from the background toward the text color, containers are the
// primary sunk into the background, and every "on-X" color is chosen for contrast (WCAG 2.x ratio).
// Values are "R G B" strings, the format index.css uses so Tailwind's opacity modifiers keep working.

const parseHex = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Linear mix: t = 0 gives a, t = 1 gives b. */
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

const BLACK = [0, 0, 0]
const WHITE = [255, 255, 255]

/** WCAG relative luminance of an [r, g, b] color. */
export function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG contrast ratio between two [r, g, b] colors (1 to 21). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The candidate with the most contrast against `bg`. */
const bestOn = (bg, candidates) => candidates.reduce((best, c) => (contrast(c, bg) > contrast(best, bg) ? c : best))

/** Moves `color` toward `target` until it reaches `ratio` against `bg` (or `target` itself). */
function ensureContrast(color, bg, target, ratio = 4.5) {
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(color, target, t)
    if (contrast(c, bg) >= ratio) return c
  }
  return target
}

const rgb = (c) => c.join(' ')

/**
 * @param {{ background: string, primary: string, text: string }} brand  #RRGGBB colors
 * @returns {{ isDark: boolean, vars: Record<string, string> }}  CSS custom properties for <html>
 */
export function paletteFromBrand({ background, primary, text }) {
  const bg = parseHex(background)
  const fg = parseHex(text)
  const pr = parseHex(primary)
  const isDark = luminance(bg) < 0.2
  // "Further from the page" for containers: darker than the page on dark themes, white on light.
  const deep = isDark ? BLACK : WHITE
  const step = (t) => mix(bg, fg, t)

  const onSurface = ensureContrast(fg, bg, isDark ? WHITE : BLACK, 7)
  const onSurfaceVariant = ensureContrast(mix(fg, bg, 0.3), bg, onSurface, 4.5)
  const onPrimary = bestOn(pr, [bg, fg, BLACK, WHITE])

  // The app uses primary-container mostly as the hover/pressed shade of primary buttons, still
  // with on-primary text (and phones keep :hover after a tap). So it is the primary moved away from
  // its text color: on-primary stays readable on it, and it doubles as on-primary-container.
  const awayFromText = luminance(onPrimary) < luminance(pr) ? WHITE : BLACK
  const primaryContainer = mix(pr, awayFromText, 0.18)
  const onPrimaryContainer = ensureContrast(onPrimary, primaryContainer, luminance(onPrimary) < 0.5 ? BLACK : WHITE)
  const primaryLight = mix(pr, fg, 0.4)

  // Secondary: the primary hue, quieted toward the muted text color.
  const secondary = mix(pr, mix(fg, bg, 0.4), 0.55)
  const secondaryContainer = mix(secondary, bg, 0.75)
  const tertiary = mix(fg, bg, 0.4)
  const tertiaryContainer = mix(fg, bg, 0.8)

  const containerHighest = step(0.17)

  const vars = {
    '--color-background': rgb(bg),
    '--color-on-background': rgb(onSurface),
    '--color-surface': rgb(bg),
    '--color-surface-dim': rgb(mix(bg, BLACK, isDark ? 0.4 : 0.1)),
    '--color-surface-bright': rgb(step(0.2)),
    '--color-surface-container-lowest': rgb(mix(bg, deep, 0.5)),
    '--color-surface-container-low': rgb(step(0.05)),
    '--color-surface-container': rgb(step(0.08)),
    '--color-surface-container-high': rgb(step(0.12)),
    '--color-surface-container-highest': rgb(containerHighest),
    '--color-surface-variant': rgb(containerHighest),
    '--color-on-surface': rgb(onSurface),
    '--color-on-surface-variant': rgb(onSurfaceVariant),
    '--color-inverse-surface': rgb(isDark ? mix(bg, BLACK, 0.6) : onSurface),
    '--color-inverse-on-surface': rgb(isDark ? onSurface : bg),
    '--color-outline': rgb(ensureContrast(mix(fg, bg, 0.5), bg, onSurface, 3)),
    '--color-outline-variant': rgb(mix(fg, bg, 0.78)),
    '--color-surface-tint': rgb(pr),
    '--color-primary': rgb(pr),
    '--color-on-primary': rgb(onPrimary),
    '--color-primary-container': rgb(primaryContainer),
    '--color-on-primary-container': rgb(onPrimaryContainer),
    '--color-inverse-primary': rgb(primaryLight),
    '--color-secondary': rgb(secondary),
    '--color-on-secondary': rgb(bestOn(secondary, [bg, fg, BLACK, WHITE])),
    '--color-secondary-container': rgb(secondaryContainer),
    '--color-on-secondary-container': rgb(ensureContrast(mix(fg, secondary, 0.3), secondaryContainer, isDark ? WHITE : BLACK)),
    '--color-tertiary': rgb(tertiary),
    '--color-on-tertiary': rgb(bestOn(tertiary, [bg, fg, BLACK, WHITE])),
    '--color-tertiary-container': rgb(tertiaryContainer),
    '--color-on-tertiary-container': rgb(ensureContrast(mix(fg, bg, 0.15), tertiaryContainer, isDark ? WHITE : BLACK)),
    '--color-primary-fixed': rgb(mix(pr, WHITE, 0.55)),
    '--color-primary-fixed-dim': rgb(primaryLight),
    '--color-on-primary-fixed': rgb(mix(pr, BLACK, 0.82)),
    '--color-on-primary-fixed-variant': rgb(mix(pr, BLACK, 0.6)),
    '--color-secondary-fixed': rgb(mix(secondary, WHITE, 0.6)),
    '--color-secondary-fixed-dim': rgb(mix(secondary, WHITE, 0.3)),
    '--color-on-secondary-fixed': rgb(mix(secondary, BLACK, 0.82)),
    '--color-on-secondary-fixed-variant': rgb(mix(secondary, BLACK, 0.6)),
    '--color-tertiary-fixed': rgb(mix(tertiary, WHITE, 0.6)),
    '--color-tertiary-fixed-dim': rgb(mix(tertiary, WHITE, 0.3)),
    '--color-on-tertiary-fixed': rgb(mix(tertiary, BLACK, 0.82)),
    '--color-on-tertiary-fixed-variant': rgb(mix(tertiary, BLACK, 0.6)),
    // Chart colors are not brand colors: they are the validated pairs index.css already uses
    // (dark themes need their own steps for contrast).
    '--viz-income': isDark ? '57 135 229' : '42 120 214',
    '--viz-expense': isDark ? '217 89 38' : '235 104 52',
  }
  return { isDark, vars }
}
