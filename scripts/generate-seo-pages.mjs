import fs from 'node:fs'
import path from 'node:path'

const distDir = path.resolve(process.cwd(), 'dist')
const templatePath = path.join(distDir, 'index.html')

if (!fs.existsSync(templatePath)) {
  console.error('dist/index.html not found. Run vite build first.')
  process.exit(1)
}

const SITE_ORIGIN = 'https://dinhtien150598.github.io/hushdoc'
const baseHtml = fs.readFileSync(templatePath, 'utf8')

const pages = [
  {
    slug: 'redact-pdf-no-upload',
    title: 'Redact PDF Locally (No Upload) — True Pixel Redaction | HushDoc',
    description:
      'Permanently blackout emails, phone numbers, SSNs, and card numbers in PDFs without uploading anything. Flattened true redaction runs offline in your browser.',
  },
  {
    slug: 'compress-pdf-under-500kb',
    title: 'Compress PDF Under 500 KB Locally (No Upload) | HushDoc',
    description:
      'Shrink any PDF under 500 KB, 250 KB, 1 MB, or a custom KB cap without uploading private documents. Automatic binary-search DPI and JPEG quality tuning.',
  },
  {
    slug: 'strip-pdf-metadata',
    title: 'Strip Hidden PDF Metadata Offline (Author, Title, Dates) | HushDoc',
    description:
      'Remove Author, Title, Subject, Creator, and embedded timestamps from PDF files locally in your browser. Zero server uploads and instant verification proof.',
  },
]

function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

for (const page of pages) {
  const canonical = `${SITE_ORIGIN}/${page.slug}/`
  let html = baseHtml
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(page.title)}</title>`)
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeAttr(page.description)}" />`,
  )
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${escapeAttr(canonical)}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeAttr(page.title)}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeAttr(page.description)}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${escapeAttr(canonical)}" />`,
  )
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeAttr(page.title)}" />`,
  )
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeAttr(page.description)}" />`,
  )

  const targetDir = path.join(distDir, page.slug)
  fs.mkdirSync(targetDir, { recursive: true })
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8')
}

// GitHub Pages SPA fallback
fs.copyFileSync(templatePath, path.join(distDir, '404.html'))

console.log(`Generated ${pages.length} static SEO route entry pages + 404.html fallback in dist/.`)
