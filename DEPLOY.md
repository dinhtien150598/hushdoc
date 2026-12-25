# Free Deployment Guide — HushDoc ($0/month)

## Option A: Cloudflare Pages (Recommended — unlimited bandwidth, fast global CDN)
1. Push this repository to GitHub (private or public).
2. Open [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**.
3. Pick your `hushdoc` repo and set:
   - **Framework preset:** `Vite`
   - **Build command:** `pnpm build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy**. You immediately get HTTPS (`https://<project>.pages.dev`) + offline PWA Service Worker support.

## Option B: Vercel (Zero config — `vercel.json` is already included)
1. Import your `hushdoc` GitHub repo in [Vercel](https://vercel.com/new).
2. Keep defaults (`pnpm build` → `dist`).
3. Deploy.

## After Going Live (5-minute SEO Checklist)
1. Replace `https://your-domain.com` in `public/sitemap.xml` and `public/robots.txt` with your live URL (e.g. `https://hushdoc.com` or `https://hushdoc.pages.dev`).
2. Submit your sitemap in **Google Search Console**.
3. Test all 4 routes:
   - `/`
   - `/redact-pdf-no-upload`
   - `/compress-pdf-under-500kb`
   - `/strip-pdf-metadata`
4. Share honestly on **Show HN**, **`r/privacy`**, **`r/webdev`**, and **`r/indiehackers`** (sample copy is inside `ENGLISH_NOTES.md`).

## Optional Monetization Later (Polar.sh)
When traffic validates demand, add a Pro feature pack (e.g. batch multiple PDFs → ZIP + saved redaction profiles) and connect **Polar.sh** (Starter tier: $0/mo, 5% + $0.50 per sale, Vietnam payouts supported via Stripe Connect Express).
