import { useRef, useState } from 'react'
import { FileUp, Lock, Scissors, Shrink, Sparkles, ShieldCheck } from 'lucide-react'
import type { RouteConfig, RoutePath } from '../lib/routes'
import { ROUTE_CONFIGS, withBase } from '../lib/routes'

interface DropZoneProps {
  route: RouteConfig
  onNavigate: (path: RoutePath) => void
  onSelectFile: (file: File) => void
  onLoadDemo: () => void
  isLoading: boolean
  error: string | null
}

export function DropZone({ route, onNavigate, onSelectFile, onLoadDemo, isLoading, error }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    onSelectFile(file)
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-7 sm:px-6 sm:py-10">
      {/* Focused Mode / SEO Route Tabs */}
      <nav aria-label="PDF tools" className="flex flex-wrap items-center justify-center gap-1.5">
        {ROUTE_CONFIGS.map((item) => {
          const active = item.path === route.path
          return (
            <a
              key={item.path}
              href={withBase(item.path)}
              onClick={(e) => {
                e.preventDefault()
                onNavigate(item.path)
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-slate-950 bg-slate-950 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-950'
              }`}
            >
              {item.navLabel}
            </a>
          )
        })}
      </nav>

      <div className="space-y-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          {route.badge}
        </div>
        <h1 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.1]">
          {route.headlineLine1}
          <span className="block text-slate-500">{route.headlineLine2}</span>
        </h1>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
          {route.subtitle}
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        className={`relative rounded-2xl border-2 border-dashed bg-white p-8 text-center transition sm:p-12 ${
          dragging
            ? 'border-emerald-500 bg-emerald-50/40 shadow-sm'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-sm">
          <FileUp className="h-6 w-6" />
        </div>

        <h2 className="text-lg font-semibold text-slate-950">Drop a PDF here, or choose from your device</h2>
        <p className="mt-1.5 text-sm text-slate-500">Works offline on Mac, Windows, Android & iPhone Safari.</p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
          >
            <FileUp className="h-4 w-4" />
            {isLoading ? 'Loading PDF engine...' : 'Select PDF File'}
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onLoadDemo}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60 sm:w-auto"
          >
            <Sparkles className="h-4 w-4 text-emerald-600" />
            Try Demo PDF (Fake Data)
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-left text-xs leading-relaxed text-emerald-950">
        <strong className="font-semibold">{route.tipTitle}: </strong>
        <span className="text-emerald-900/90">{route.tipBody}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <FeatureCard
          icon={<Scissors className="h-4 w-4 text-slate-900" />}
          title="True Redaction"
          body="Pages are flattened into fresh pixels so hidden text under black bars can never be copied or searched."
        />
        <FeatureCard
          icon={<Shrink className="h-4 w-4 text-slate-900" />}
          title="Exact-KB Target"
          body="Binary-search compression finds the sharpest quality that fits under 150 KB, 250 KB, 500 KB, 1 MB, or custom limits."
        />
        <FeatureCard
          icon={<Lock className="h-4 w-4 text-slate-900" />}
          title="Built-in Proof"
          body="Every export is automatically re-scanned locally to verify 0 hidden text characters and 0 personal metadata fields."
        />
      </div>

      {/* Compact SEO FAQ & Privacy Proof */}
      <section aria-label="Frequently asked questions" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-950">Quick FAQ & How to Verify Privacy</h2>
        <div className="divide-y divide-slate-100">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group py-2.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold text-slate-800 hover:text-slate-950 sm:text-sm">
                <span>{faq.q}</span>
                <span className="shrink-0 text-slate-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  )
}

const FAQS = [
  {
    q: 'How can I verify my PDF is never uploaded?',
    a: 'Open browser DevTools → Network tab before dropping a file (or switch your device to Airplane Mode once "Offline ready" appears). Zero document bytes leave your browser because HushDoc bundles pdf.js and pdf-lib locally with zero backend.',
  },
  {
    q: 'How is true redaction different from drawing a black box?',
    a: 'Basic editors place a dark rectangle over selectable text, leaving it easy to highlight, copy, or extract. HushDoc flattens every page into fresh pixels after painting redaction bars, strips metadata, and re-scans the exported PDF to confirm 0 hidden text characters remain.',
  },
  {
    q: 'Why did my tiny vector PDF get bigger on "Sharp" mode?',
    a: 'Flattening converts vector text into raster images to permanently destroy the hidden text layer. If you need a smaller file for an upload portal, pick a target preset (500 KB, 250 KB, or 150 KB) or turn on Grayscale.',
  },
  {
    q: 'Does HushDoc work on iPhone Safari and Android offline?',
    a: 'Yes. Tap Share → Add to Home Screen in Safari (or Install in Chrome) after your first visit. All processing runs directly on your device with no account or app store download required.',
  },
]

function FeatureCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">{icon}</div>
      <h3 className="text-sm font-semibold text-slate-950">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">{body}</p>
    </div>
  )
}
