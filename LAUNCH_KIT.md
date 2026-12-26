# HushDoc Launch Kit (Copy-Paste Ready)

Everything below uses honest, zero-hype engineering language so technical communities (`Show HN`, `r/privacy`, `r/webdev`, `r/indiehackers`) actually welcome it.

- **Live URL:** `https://dinhtien150598.github.io/hushdoc/`
- **GitHub Repo:** `https://github.com/dinhtien150598/hushdoc`
- **Sitemap:** `https://dinhtien150598.github.io/hushdoc/sitemap.xml`

---

## 1. Google Search Console (Done — `googled18812e92881653f.html`)
- Property verified: `https://dinhtien150598.github.io/hushdoc/` (keep `public/googled18812e92881653f.html` in the repo).
- Sitemap submitted: `https://dinhtien150598.github.io/hushdoc/sitemap.xml` (4 URLs).

---

## 2. Show HN (Hacker News)
**Title:**
> `Show HN: HushDoc – True PDF redaction and exact-KB compression, 100% client-side`

**URL:** `https://dinhtien150598.github.io/hushdoc/`

**First Comment:**
> Hey HN — I built HushDoc because two everyday document tasks kept annoying me:
> 1. Many "free PDF redactors" just draw a dark rectangle on top of text, leaving the underlying text layer selectable and searchable.
> 2. Upload portals (visa/university/tax/HR) enforce strict caps like "under 500 KB", and I didn't want to upload bank statements or IDs to a random server.
>
> HushDoc runs 100% locally in your browser (bundled `pdfjs-dist` worker + `pdf-lib`, zero external CDNs, MIT-licensed):
> - Flattens each page into fresh pixels after painting redaction bars so hidden text is permanently destroyed.
> - Strips document metadata (`Title`, `Author`, `Subject`, `Creator`, timestamps).
> - Automatically re-scans the exported PDF with `pdf.js` and prints a proof banner (`0 hidden text chars • 0 personal metadata fields`).
> - Uses binary search over JPEG quality + descending DPI steps to hit an exact KB target (`150 KB`, `250 KB`, `500 KB`, `1 MB`, `2 MB`, or custom).
> - Includes a one-click fake 2-page Demo PDF so you don't need to drop a real document to test it.
> - Works offline as a PWA once loaded.
>
> One tradeoff to know upfront: pixel flattening turns vector text into raster JPEG pages, so tiny vector PDFs can get larger if you keep the "Sharp" (no limit) setting — pick a target KB or Grayscale if size matters.
>
> Repo is MIT: https://github.com/dinhtien150598/hushdoc — happy to hear feedback, edge cases with weird scanned PDFs, or mobile Safari bugs.

---

## 3. Reddit — `r/privacy`
**Title:**
> `Built an open-source, offline-capable PDF redactor & metadata wiper (zero uploads, MIT)`

**Body:**
> When sending IDs, rental packets, or bank statements to strict upload portals, I hate uploading them to random online PDF editors — and a lot of editors only place a black box *over* selectable text.
>
> I made **HushDoc** (MIT, zero tracking, zero external CDNs, bundled pdf.js worker):
> - **True redaction:** flattens pages into fresh pixels after drawing redaction bars, then re-scans the output to verify `0 hidden text chars` and `0 personal metadata fields`.
> - **Local PII auto-detect:** regex scan for emails, phone numbers, SSNs, card numbers, and custom keywords (you still visually verify before exporting).
> - **Exact-KB compression:** tunes DPI + JPEG quality locally to fit caps like 500 KB or 250 KB.
> - **Works offline:** installs as a PWA; feel free to test in Airplane Mode or watch DevTools → Network.
>
> Live: https://dinhtien150598.github.io/hushdoc/
> Source: https://github.com/dinhtien150598/hushdoc
>
> Always visually inspect redacted docs before submitting them anywhere. Feedback or bug reports welcome!

---

## 4. Reddit — `r/webdev`
**Title:**
> `I built a 100% client-side PDF redactor & exact-KB compressor with React, Vite 8, pdf.js, and pdf-lib (MIT)`

**Body:**
> Wanted to share a small zero-backend utility I built for true PDF redaction + exact-KB compression: https://dinhtien150598.github.io/hushdoc/ (source: https://github.com/dinhtien150598/hushdoc).
>
> A few fun technical details:
> - **Zero CDN calls:** bundled legacy `pdfjs-dist` worker, CMaps, and standard fonts locally so everything runs offline inside a tiny Service Worker.
> - **Code-splitting:** dynamic imports keep the initial landing JS at ~85 kB gzip, loading `pdf.js` / `pdf-lib` only when a PDF opens.
> - **iOS 17.3.1 WebKit lessons:** `pdfjs-dist` v6 legacy still calls `ArrayBuffer.prototype.transferToFixedLength` inside its font compiler (added in Safari 17.4!), silently leaving fonts unloaded and text blank. Polyfilling `transferToFixedLength` + `Promise.withResolvers` + `AbortSignal.any` in both main and worker scopes, plus `disableFontFace: true` (pure-JS glyph path rendering), fixed embedded Vietnamese/CJK PDFs cleanly on a real iPhone XR.
> - **Proportional glyph bounding boxes & rotation:** handles `0°`/`90°`/`270°` text axes, uses offscreen `Canvas.measureText()` with sanitized embedded font hints, and area-based dedupe so adjacent `email | +84 phone` matches never drop each other.
> - **Static SEO pages without SSR:** a compact post-build script emits per-route `index.html` files with tailored `<title>`, `<meta>`, canonical tags, and JSON-LD `WebApplication` schema.
>
> Tradeoff: flattening destroys hidden text cleanly, but converts vector pages to raster images. Let me know if you spot any edge cases on complex PDFs or mobile browsers!

---

## 5. X (Twitter) Short Post
> Tired of "free PDF editors" that ask you to upload bank statements — or only draw a black rectangle over selectable text?
>
> Built **HushDoc** (free, open-source, 0 uploads):
> • True pixel-flattened redaction + PII auto-detect
> • Exact-KB compressor (150 KB / 250 KB / 500 KB / custom)
> • Auto-verifies 0 hidden chars & 0 metadata
> • Works offline in your browser
>
> Try the fake Demo PDF: https://dinhtien150598.github.io/hushdoc/
> Code (MIT): https://github.com/dinhtien150598/hushdoc
