# Test media

`test-manifest.json` lists every image: `source_type` (`google-ref` | `facebook-ref` | `commons-licensed` |
`local-fallback`), source page, author and licence. `/thong-tin#nguon-anh` is generated from it.

- `ref/` — third-party photos of the temple with NO licence. Git-ignored. `pnpm media:fetch` downloads them.
- `test/` — Commons photos with a licence (illustrations, not the temple).
- `fallback/` — hand-drawn SVG.

Load order in the browser: local copy (if present at build time) → remote URL → SVG fallback.
Get written permission or the temple's own photos before removing `noindex`.
