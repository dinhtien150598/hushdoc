# HushDoc

Private, 100% client-side PDF redactor and exact-KB compressor.

- **True Redaction:** Flattens PDF pages into fresh pixels after painting redaction bars, destroying hidden text layers underneath.
- **Auto-Detect PII:** Local regex scanner for emails, phone numbers, SSN/Tax IDs, card numbers, and custom keywords.
- **Exact-KB Compression:** Binary-search JPEG quality + adaptive DPI scaling to fit strict upload limits (250 KB, 500 KB, 1 MB, 2 MB, or custom).
- **Zero Uploads:** Uses bundled `pdfjs-dist` worker + `pdf-lib`. No backend, no tracking, no accounts, no server cost.

## Scripts

```bash
pnpm install
pnpm dev      # Start local dev server
pnpm lint     # Run oxlint
pnpm build    # Typecheck + production build into dist/
pnpm preview  # Preview dist/ locally
```

## Free Deployment

Deploy `dist/` to **Cloudflare Pages**, **Vercel**, or **GitHub Pages** for $0/month.

## Future Pro Path (Optional)

Once organic traffic is validated, add batch ZIP export + license keys via **Polar.sh** (supports Vietnam payouts via Stripe Connect Express; Starter tier has no monthly fee).
