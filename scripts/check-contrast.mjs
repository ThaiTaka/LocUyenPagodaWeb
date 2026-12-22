// Verifies WCAG AA for every text/background pair used by both themes.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const TEXT = 4.5;
const UI = 3;
const BACKGROUNDS = ['bg', 'surface', 'cream', 'mint', 'sky', 'jade'];

export const PAIRS = [
  ...['text', 'muted', 'heading', 'primary', 'amber-700'].flatMap((fg) =>
    BACKGROUNDS.map((bg) => [fg, bg, TEXT]),
  ),
  ['on-primary', 'primary', TEXT],
  ['on-amber', 'amber-500', TEXT],
  ['footer-text', 'footer-bg', TEXT],
  ['amber-700', 'bg', UI], // focus ring
];

export function contrast(a, b) {
  const luminance = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export function readThemes(css) {
  const themes = {};
  for (const [, name, block] of css.matchAll(/\[data-theme='(\w+)'\]\s*\{([^}]*)\}/g)) {
    themes[name] = Object.fromEntries(
      [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, key, value]) => [key, value]),
    );
  }
  return themes;
}

export function failures(themes) {
  return Object.entries(themes).flatMap(([theme, vars]) =>
    PAIRS.map(([fg, bg, min]) => ({
      theme,
      fg,
      bg,
      min,
      ratio: contrast(vars[fg], vars[bg]),
    })).filter((result) => !(result.ratio >= result.min)),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  const themes = readThemes(css);
  const failed = failures(themes);
  for (const f of failed) {
    console.error(`FAIL [${f.theme}] ${f.fg} on ${f.bg}: ${f.ratio.toFixed(2)} < ${f.min}`);
  }
  console.log(
    `${Object.keys(themes).length} themes, ${PAIRS.length} pairs, ${failed.length} failures`,
  );
  process.exit(failed.length ? 1 : 0);
}
