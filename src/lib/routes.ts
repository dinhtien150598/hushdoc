export type RoutePath =
  | '/'
  | '/redact-pdf-no-upload'
  | '/compress-pdf-under-500kb'
  | '/strip-pdf-metadata'

export interface RouteConfig {
  path: RoutePath
  navLabel: string
  title: string
  description: string
  badge: string
  headlineLine1: string
  headlineLine2: string
  subtitle: string
  defaultTargetKB: number | null
  defaultStripMetadata: boolean
  defaultGrayscale: boolean
  tipTitle: string
  tipBody: string
}

export const ROUTE_CONFIGS: RouteConfig[] = [
  {
    path: '/',
    navLabel: 'All-in-one',
    title: 'HushDoc — Private Local PDF Redactor & Exact-KB Compressor',
    description:
      'Permanently redact sensitive info and compress PDFs to an exact KB or MB size locally in your browser. Zero uploads, zero tracking, 100% free.',
    badge: '100% Client-Side • Zero Uploads',
    headlineLine1: 'Hush sensitive PDFs.',
    headlineLine2: 'Shrink to the exact KB.',
    subtitle:
      'Permanently flatten blacked-out text, strip hidden metadata, and compress PDFs to fit strict portal limits — all inside your browser. Your files never touch a server.',
    defaultTargetKB: 500,
    defaultStripMetadata: true,
    defaultGrayscale: false,
    tipTitle: 'Why HushDoc is safer than normal editors',
    tipBody:
      'Ordinary editors draw a black shape over text — anyone can still copy or search underneath. HushDoc flattens pages into fresh pixels and verifies zero hidden text remains.',
  },
  {
    path: '/redact-pdf-no-upload',
    navLabel: 'Redact PDF',
    title: 'Redact PDF Locally (No Upload) — True Pixel Redaction | HushDoc',
    description:
      'Permanently blackout emails, phone numbers, SSNs, and card numbers in PDFs without uploading anything. Flattened true redaction runs offline in your browser.',
    badge: 'True Pixel Redaction • Offline Safe',
    headlineLine1: 'Redact PDFs privately.',
    headlineLine2: 'Zero bytes leave your device.',
    subtitle:
      'Auto-detect emails, phone numbers, SSNs, card numbers, and custom keywords — or drag to mask manually. Pages are flattened into fresh pixels so hidden text is permanently destroyed.',
    defaultTargetKB: null,
    defaultStripMetadata: true,
    defaultGrayscale: false,
    tipTitle: 'Verify before you send',
    tipBody:
      'After exporting, HushDoc automatically re-scans the output PDF right in your browser to verify 0 hidden characters and 0 personal metadata fields remain.',
  },
  {
    path: '/compress-pdf-under-500kb',
    navLabel: 'Under 500 KB',
    title: 'Compress PDF Under 500 KB Locally (No Upload) | HushDoc',
    description:
      'Shrink any PDF under 500 KB, 250 KB, 1 MB, or a custom KB cap without uploading private documents. Automatic binary-search DPI and JPEG quality tuning.',
    badge: 'Exact-KB Target • No Upload',
    headlineLine1: 'Compress PDF under 500 KB.',
    headlineLine2: 'Keep it crisp. Never upload.',
    subtitle:
      'Built for strict visa, university, tax, and job portal limits. HushDoc tunes DPI and JPEG quality locally using binary search to hit the sharpest PDF under your exact KB target.',
    defaultTargetKB: 500,
    defaultStripMetadata: true,
    defaultGrayscale: false,
    tipTitle: 'Need under 250 KB or 150 KB?',
    tipBody:
      'Switch on Grayscale for scanned IDs, bank statements, or forms — it typically cuts file size dramatically while keeping black-on-white text easy to read.',
  },
  {
    path: '/strip-pdf-metadata',
    navLabel: 'Strip Metadata',
    title: 'Strip Hidden PDF Metadata Offline (Author, Title, Dates) | HushDoc',
    description:
      'Remove Author, Title, Subject, Creator, and embedded timestamps from PDF files locally in your browser. Zero server uploads and instant verification proof.',
    badge: 'Metadata Wiper • Local Proof',
    headlineLine1: 'Strip hidden PDF metadata.',
    headlineLine2: 'Leave zero digital crumbs.',
    subtitle:
      'PDFs quietly carry your name, software version, title, subject, and creation dates. HushDoc wipes document metadata and flattens hidden annotations without leaving your browser.',
    defaultTargetKB: null,
    defaultStripMetadata: true,
    defaultGrayscale: false,
    tipTitle: 'What gets wiped automatically',
    tipBody:
      'Title, Author, Subject, Keywords, Creator, creation date, and modification date are cleared before export — and re-checked automatically by the built-in verifier.',
  },
]

export function getBasePrefix(): string {
  const base = import.meta.env.BASE_URL || '/'
  if (base === '/') return ''
  return base.replace(/\/+$/, '')
}

export function withBase(routePath: RoutePath): string {
  const prefix = getBasePrefix()
  if (routePath === '/') return prefix ? `${prefix}/` : '/'
  return `${prefix}${routePath}`
}

export function stripBase(pathname: string): string {
  const prefix = getBasePrefix()
  let clean = pathname
  if (prefix && (clean === prefix || clean.startsWith(`${prefix}/`))) {
    clean = clean.slice(prefix.length) || '/'
  }
  return clean.replace(/\/+$/, '') || '/'
}

export function getRouteConfig(pathname: string): RouteConfig {
  const normalized = stripBase(pathname)
  return ROUTE_CONFIGS.find((r) => r.path === normalized) ?? ROUTE_CONFIGS[0]
}
