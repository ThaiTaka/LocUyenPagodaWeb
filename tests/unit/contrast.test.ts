import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, failures, readThemes } from '../../scripts/check-contrast.mjs';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');

describe('design tokens', () => {
  it('computes the WCAG reference ratio', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
  });

  it('both themes pass WCAG AA', () => {
    const themes = readThemes(css);
    expect(Object.keys(themes).sort()).toEqual(['chua', 'ulv']);
    expect(failures(themes)).toEqual([]);
  });
});
