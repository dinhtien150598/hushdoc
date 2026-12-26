# Free Deployment Guide — HushDoc ($0/month)

## Current Live Host
- **GitHub Pages ($0/mo):** https://dinhtien150598.github.io/hushdoc/ (auto-deployed via `.github/workflows/deploy-pages.yml`).
- Note: GitHub Pages does not support custom HTTP response headers, so HushDoc enforces its CSP via `<meta http-equiv="Content-Security-Policy">`. Both `public/_headers` (Cloudflare Pages) and `vercel.json` (Vercel) are pre-configured with full HTTP security headers (`frame-ancestors 'none'`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `COOP`, `CORP`) for when you migrate.

## Option A: Cloudflare Pages (Recommended upgrade — HTTP security headers + unlimited bandwidth)
1. Open [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick your `hushdoc` repo and set:
   - **Framework preset:** `Vite`
   - **Build command:** `pnpm build`
   - **Build output directory:** `dist`
3. Click **Save and Deploy**. You immediately get HTTPS (`https://<project>.pages.dev`), offline PWA Service Worker support, and automatic `public/_headers` enforcement.

## Option B: Vercel (Zero config — `vercel.json` is already included)
1. Import your `hushdoc` GitHub repo in [Vercel](https://vercel.com/new).
2. Keep defaults (`pnpm build` → `dist`).
3. Deploy.

## After Going Live (SEO Checklist)
- Google Search Console verified via `public/googled18812e92881653f.html`; sitemap `https://dinhtien150598.github.io/hushdoc/sitemap.xml` submitted.
- Test all 4 routes:
  - `/`
  - `/redact-pdf-no-upload/`
  - `/compress-pdf-under-500kb/`
  - `/strip-pdf-metadata/`
- Share honestly on **Show HN**, **`r/privacy`**, **`r/webdev`**, and **X** (copy-paste drafts are inside `LAUNCH_KIT.md`).

## Optional Monetization Later (Polar.sh)
When traffic validates demand, add a Pro feature pack (e.g. batch multiple PDFs → ZIP + saved redaction profiles) and connect **Polar.sh** (Starter tier: $0/mo, 5% + $0.50 per sale, Vietnam payouts supported via Stripe Connect Express).
