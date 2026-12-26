# HushDoc

**Private, 100% client-side PDF redactor, metadata wiper, and exact-KB compressor.**

- **Live App:** https://dinhtien150598.github.io/hushdoc/
- **License:** MIT
- **Privacy:** Zero uploads, zero accounts, zero tracking, zero external CDNs.

## Focused Tools

- [All-in-one](https://dinhtien150598.github.io/hushdoc/) — Redact, wipe metadata, and compress in one pass
- [Redact PDF (No Upload)](https://dinhtien150598.github.io/hushdoc/redact-pdf-no-upload/) — True pixel-flattened redaction + local PII regex auto-detect
- [Compress PDF Under 500 KB](https://dinhtien150598.github.io/hushdoc/compress-pdf-under-500kb/) — Binary-search DPI + JPEG quality tuning for strict upload caps
- [Strip PDF Metadata](https://dinhtien150598.github.io/hushdoc/strip-pdf-metadata/) — Clear Title, Author, Subject, Creator, and timestamps

## Key Features

- **True Destructive Redaction:** Pages are flattened to fresh pixels after painting solid black/white bars so hidden text layers cannot be copied or searched.
- **Built-in Output Verifier:** Automatically re-opens exported PDFs with `pdf.js` to prove `0 hidden text chars • 0 personal metadata fields`.
- **Proportional PII Auto-Detect:** Detects emails, US/international/VN phone numbers, SSNs, card numbers, and custom keywords across horizontal and rotated (`90°`/`270°`) pages using `Canvas.measureText` + embedded font metrics.
- **Unicode / CJK / Embedded Fonts Offline:** Bundles local `pdf.js` CMaps and standard fonts and renders glyphs via pure-JS vector paths (`disableFontFace: true`) — verified on Vietnamese diacritics, CJK, scanned PDFs, rotated pages, and real **iOS 17.3.1** (iPhone XR).
- **Pre-iOS-17.4 Safe:** Ships legacy `pdfjs-dist` + minimal main/worker polyfills (`Promise.withResolvers`, `AbortSignal.any`, `toSpliced`, `findLast`, `ArrayBuffer.prototype.transferToFixedLength`).
- **Exact-KB Compression:** Presets (`Sharp`, `2 MB`, `1 MB`, `500 KB`, `250 KB`, `150 KB`) plus custom KB cap and optional Grayscale mode.
- **Security Hardened:** Strict CSP (`default-src 'self'`, `object-src 'none'`, `form-action 'none'`), `50 MB` file cap, `100`-page cap, bounded regexes against ReDoS, and pre-configured Cloudflare Pages (`public/_headers`) + Vercel (`vercel.json`) HTTP security headers.
- **Keyboard Shortcuts:** `Cmd/Ctrl + Z` undo, `Delete`/`Backspace` remove selected box, `←`/`→` switch pages.
- **Offline PWA:** Caches the app shell and bundled `pdf.js` worker locally so it runs even in Airplane Mode.
- **Demo PDF Generator:** One-click fake 2-page PDF so you can test everything safely.

## Local Development

```bash
pnpm install
pnpm dev      # Start local dev server
pnpm lint     # Run oxlint
pnpm build    # Typecheck + production build + static SEO pages
pnpm preview  # Preview dist/ locally
```

## Verify Zero Uploads Yourself

Open DevTools → **Network**, load any PDF (or the built-in Demo PDF), redact, and export. Zero document bytes leave your browser.

## Docs

- [DEPLOY.md](./DEPLOY.md) — Free hosting notes (Cloudflare Pages / Vercel / GitHub Pages)
- [LAUNCH_KIT.md](./LAUNCH_KIT.md) — Ready-to-paste Show HN / Reddit / Search Console checklist
- [ENGLISH_NOTES.md](./ENGLISH_NOTES.md) — English product vocabulary glossary
