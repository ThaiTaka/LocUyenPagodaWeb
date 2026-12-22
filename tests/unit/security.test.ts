import { describe, expect, it } from 'vitest';
import { csrfToken } from '@/lib/auth/tokens';
import { renderMarkdown } from '@/lib/markdown';
import { readUpload, sniffImage } from '@/lib/services/uploads';
import { safeNext } from '@/lib/web/form';
import { sameOrigin, validCsrf } from '@/lib/web/security';

const secret = 's'.repeat(40);

describe('CSRF', () => {
  it('accepts only the token bound to this visitor and session', () => {
    const token = csrfToken(secret, 'nonce', 'session');
    expect(validCsrf(secret, 'nonce', 'session', token)).toBe(true);
    expect(validCsrf(secret, 'nonce', 'other-session', token)).toBe(false);
    expect(validCsrf(secret, 'other-nonce', 'session', token)).toBe(false);
    expect(validCsrf(secret, 'nonce', 'session', undefined)).toBe(false);
    expect(validCsrf(secret, 'nonce', 'session', '')).toBe(false);
  });

  it('checks the Origin header behind a TLS proxy', () => {
    const site = 'https://chua.example';
    expect(sameOrigin('https://chua.example', 'chua.example', site)).toBe(true);
    expect(sameOrigin('http://localhost:4321', 'localhost:4321', site)).toBe(true);
    expect(sameOrigin('https://evil.example', 'chua.example', site)).toBe(false);
    expect(sameOrigin('null', 'chua.example', site)).toBe(false);
  });
});

describe('redirect targets', () => {
  it('stays on this site', () => {
    expect(safeNext('/quan-tri/bai-viet', '/')).toBe('/quan-tri/bai-viet');
    for (const hostile of ['//evil.example', '/\\evil.example', 'https://evil.example', '/a\n']) {
      expect(safeNext(hostile, '/')).toBe('/');
    }
  });
});

describe('markdown', () => {
  it('neutralises raw HTML and script links', () => {
    const { html } = renderMarkdown(
      '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))',
    );
    expect(html).not.toMatch(/<script|<img|href="javascript/i);
    expect(html).toContain('&lt;script&gt;');
  });

  it('keeps tables and gives headings anchors', () => {
    const { html, headings } = renderMarkdown('## Phần một\n\n| a |\n| - |\n| 1 |');
    expect(headings).toEqual([{ id: 'phan-mot-1', text: 'Phần một' }]);
    expect(html).toContain('<h2 id="phan-mot-1">');
    expect(html).toContain('<table>');
  });
});

describe('uploads', () => {
  it('trusts magic bytes, not file names', async () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0]))).toBe('jpg');
    expect(sniffImage(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
    expect(await readUpload('../../.env')).toBeNull();
    expect(await readUpload('a'.repeat(32) + '.svg')).toBeNull();
  });
});
