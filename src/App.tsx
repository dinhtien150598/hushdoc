import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  EyeOff,
  FileText,
  FolderOpen,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Shrink,
  Trash2,
  Undo2,
  AlertTriangle,
  WifiOff,
  ShieldAlert,
} from 'lucide-react'
import type {
  DetectionRuleState,
  ExportProgress,
  ExportResult,
  NormalizedRect,
  RedactionBox,
  RedactionFill,
} from './types/pdf'
import type { LoadedPdf } from './lib/pdfEngine'
import { createId, formatBytes } from './lib/format'
import { isDuplicateBox, parseKeywords } from './lib/pii'
import { getRouteConfig, withBase, type RoutePath } from './lib/routes'
import { DropZone } from './components/DropZone'
import { PageCanvas } from './components/PageCanvas'
import { DebugOverlay } from './components/DebugOverlay'

const TARGET_PRESETS: Array<{ label: string; kb: number | null; hint: string }> = [
  { label: 'Sharp', kb: null, hint: 'No limit' },
  { label: '2 MB', kb: 2048, hint: 'Most portals' },
  { label: '1 MB', kb: 1024, hint: 'Visa / HR' },
  { label: '500 KB', kb: 500, hint: 'Strict upload' },
  { label: '250 KB', kb: 250, hint: 'Tiny cap' },
  { label: '150 KB', kb: 150, hint: 'Ultra light' },
]

const MAX_FILE_BYTES = 50 * 1024 * 1024

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [pathname, setPathname] = useState<string>(() => window.location.pathname)
  const route = useMemo(() => getRouteConfig(pathname), [pathname])

  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [fileName, setFileName] = useState('')
  const [originalBytes, setOriginalBytes] = useState(0)
  const [pageIndex, setPageIndex] = useState(0)
  const [boxes, setBoxes] = useState<RedactionBox[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [rules, setRules] = useState<DetectionRuleState>({
    email: true,
    phone: true,
    ssn: true,
    card: true,
  })
  const [keywordsInput, setKeywordsInput] = useState('')
  const [fill, setFill] = useState<RedactionFill>('black')
  const [grayscale, setGrayscale] = useState<boolean>(route.defaultGrayscale)
  const [stripMetadata, setStripMetadata] = useState<boolean>(route.defaultStripMetadata)

  const [targetKB, setTargetKB] = useState<number | null>(route.defaultTargetKB)
  const [customKB, setCustomKB] = useState('')

  const [loadingFile, setLoadingFile] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [result, setResult] = useState<ExportResult | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offlineReady, setOfflineReady] = useState(
    () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller),
  )

  // Keep <title> and meta description aligned with the active SEO route
  useEffect(() => {
    document.title = route.title
    const desc = document.querySelector('meta[name="description"]')
    if (desc) desc.setAttribute('content', route.description)
  }, [route])

  // Browser back/forward navigation support
  useEffect(() => {
    const onPopState = () => {
      const nextRoute = getRouteConfig(window.location.pathname)
      setPathname(window.location.pathname)
      setTargetKB(nextRoute.defaultTargetKB)
      setStripMetadata(nextRoute.defaultStripMetadata)
      setGrayscale(nextRoute.defaultGrayscale)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Offline PWA readiness badge
  useEffect(() => {
    const onOfflineReady = () => setOfflineReady(true)
    window.addEventListener('hushdoc-offline-ready', onOfflineReady)
    return () => window.removeEventListener('hushdoc-offline-ready', onOfflineReady)
  }, [])

  // Clean up object URLs on replacement or unmount
  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    }
  }, [downloadUrl])

  // Clean up pdf.js worker document on replacement
  useEffect(() => {
    return () => {
      pdf?.loadingTask.destroy().catch(() => {})
    }
  }, [pdf])

  // Keyboard shortcuts while editing a PDF (ignored inside form inputs)
  useEffect(() => {
    if (!pdf) return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        setBoxes((prev) => (prev.length === 0 ? prev : prev.slice(0, -1)))
        setSelectedId(null)
        setResult(null)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault()
        setBoxes((prev) => prev.filter((b) => b.id !== selectedId))
        setSelectedId(null)
        setResult(null)
      } else if (e.key === 'ArrowLeft') {
        setPageIndex((i) => Math.max(0, i - 1))
      } else if (e.key === 'ArrowRight') {
        setPageIndex((i) => Math.min(pdf.pageCount - 1, i + 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pdf, selectedId])

  const pageBoxes = useMemo(
    () => boxes.filter((b) => b.pageIndex === pageIndex),
    [boxes, pageIndex],
  )

  const navigate = (nextPath: RoutePath) => {
    const fullPath = withBase(nextPath)
    if (window.location.pathname !== fullPath) {
      window.history.pushState({}, '', fullPath)
    }
    const nextRoute = getRouteConfig(fullPath)
    setPathname(fullPath)
    setCustomKB('')
    setTargetKB(nextRoute.defaultTargetKB)
    setStripMetadata(nextRoute.defaultStripMetadata)
    setGrayscale(nextRoute.defaultGrayscale)
  }

  const invalidateResult = () => {
    setResult(null)
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl)
      setDownloadUrl(null)
    }
  }

  const openBytes = async (bytes: Uint8Array, name: string) => {
    setLoadingFile(true)
    setError(null)
    setNotice(null)
    invalidateResult()
    try {
      const { loadPdfFromBytes } = await import('./lib/pdfEngine')
      const loaded = await loadPdfFromBytes(bytes)
      setPdf(loaded)
      setFileName(name)
      setOriginalBytes(bytes.byteLength)
      setPageIndex(0)
      setBoxes([])
      setSelectedId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this PDF. It may be corrupted or encrypted.')
    } finally {
      setLoadingFile(false)
    }
  }

  const handleSelectFile = async (file: File) => {
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setError('Please select a PDF file (.pdf).')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('This file exceeds the 50 MB local safety limit. Please split it before opening.')
      return
    }
    const buf = await file.arrayBuffer()
    await openBytes(new Uint8Array(buf), file.name)
  }

  const handleLoadDemo = async () => {
    setLoadingFile(true)
    setError(null)
    try {
      const { createSamplePdf } = await import('./lib/samplePdf')
      const sample = await createSamplePdf()
      await openBytes(sample.bytes, sample.fileName)
      setKeywordsInput('PROJECT-PINEAPPLE')
      setNotice('Demo PDF loaded. Click "Auto-detect PII" or drag across any text to redact.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate demo PDF.')
      setLoadingFile(false)
    }
  }

  const handleAutoDetect = async () => {
    if (!pdf) return
    setScanning(true)
    setNotice(null)
    setError(null)
    try {
      const { detectSensitiveAcrossDocument } = await import('./lib/pdfEngine')
      const keywords = parseKeywords(keywordsInput)
      const detected = await detectSensitiveAcrossDocument(pdf.doc, rules, keywords)
      if (detected.length === 0) {
        setNotice('No matching PII or keywords found. You can still draw redaction boxes manually.')
        return
      }
      setBoxes((prev) => {
        const next = [...prev]
        let added = 0
        for (const candidate of detected) {
          const dup = next.some(
            (existing) => existing.pageIndex === candidate.pageIndex && isDuplicateBox(existing, candidate),
          )
          if (!dup) {
            next.push(candidate)
            added += 1
          }
        }
        setNotice(
          added > 0
            ? `Added ${added} redaction box${added === 1 ? '' : 'es'} across ${pdf.pageCount} page${pdf.pageCount === 1 ? '' : 's'}. Review before exporting.`
            : 'All detected items are already covered.',
        )
        return next
      })
      invalidateResult()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-detect failed on this PDF.')
    } finally {
      setScanning(false)
    }
  }

  const handleAddManualBox = (rect: NormalizedRect) => {
    const box: RedactionBox = {
      id: createId('man'),
      pageIndex,
      category: 'manual',
      label: `Page ${pageIndex + 1} box`,
      ...rect,
    }
    setBoxes((prev) => [...prev, box])
    setSelectedId(box.id)
    invalidateResult()
  }

  const handleDeleteBox = (id: string) => {
    setBoxes((prev) => prev.filter((b) => b.id !== id))
    if (selectedId === id) setSelectedId(null)
    invalidateResult()
  }

  const handleUndo = () => {
    setBoxes((prev) => (prev.length === 0 ? prev : prev.slice(0, -1)))
    setSelectedId(null)
    invalidateResult()
  }

  const handleClearPage = () => {
    setBoxes((prev) => prev.filter((b) => b.pageIndex !== pageIndex))
    setSelectedId(null)
    invalidateResult()
  }

  const handleClearAll = () => {
    setBoxes([])
    setSelectedId(null)
    invalidateResult()
  }

  const handleExport = async () => {
    if (!pdf) return
    setExporting(true)
    setError(null)
    setNotice(null)
    invalidateResult()

    const parsedCustom = Number(customKB.trim())
    const effectiveTargetKB =
      customKB.trim() && Number.isFinite(parsedCustom) && parsedCustom >= 30
        ? Math.round(parsedCustom)
        : targetKB

    try {
      const { buildRedactedAndCompressedPdf, verifyCleanPdfBlob } = await import('./lib/pdfEngine')
      const output = await buildRedactedAndCompressedPdf(
        pdf.doc,
        fileName,
        originalBytes,
        boxes,
        {
          targetKB: effectiveTargetKB,
          grayscale,
          fill,
          stripMetadata,
        },
        (p) => setProgress(p),
      )

      setProgress({
        stage: 'packaging',
        current: 1,
        total: 1,
        message: 'Re-scanning exported PDF to verify zero hidden text...',
      })
      const verification = await verifyCleanPdfBlob(output.blob)
      const url = URL.createObjectURL(output.blob)
      setDownloadUrl(url)
      setResult({ ...output, verification })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed. Try a smaller PDF or lower DPI.')
    } finally {
      setExporting(false)
    }
  }

  const handleDownload = () => {
    if (!downloadUrl || !result) return
    const a = document.createElement('a')
    a.href = downloadUrl
    a.download = result.fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const handleReset = () => {
    invalidateResult()
    setPdf(null)
    setFileName('')
    setOriginalBytes(0)
    setBoxes([])
    setSelectedId(null)
    setPageIndex(0)
    setNotice(null)
    setError(null)
    setProgress(null)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f7f9] text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleSelectFile(f)
          e.target.value = ''
        }}
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2.5 text-left"
          >
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="HushDoc" className="h-8 w-8 rounded-lg shadow-xs" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-950">HushDoc</div>
              <div className="hidden text-[11px] text-slate-500 sm:block">Private Local PDF Toolkit</div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {offlineReady && (
              <span className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 sm:inline-flex">
                <WifiOff className="h-3 w-3 text-emerald-600" />
                Offline ready
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Local only
            </span>
            {pdf && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Open PDF</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!pdf ? (
          <DropZone
            route={route}
            onNavigate={navigate}
            onSelectFile={(f) => void handleSelectFile(f)}
            onLoadDemo={() => void handleLoadDemo()}
            isLoading={loadingFile}
            error={error}
          />
        ) : (
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            {/* Left Column: Page Viewer & Drawing Canvas */}
            <section className="flex flex-col gap-3">
              {/* File info & page controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                  <span className="truncate text-sm font-semibold text-slate-900">{fileName}</span>
                  <span className="mono-num shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {formatBytes(originalBytes)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pageIndex === 0}
                    onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-35"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="mono-num min-w-[68px] text-center text-xs font-semibold text-slate-700">
                    Page {pageIndex + 1} / {pdf.pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={pageIndex >= pdf.pageCount - 1}
                    onClick={() => setPageIndex((i) => Math.min(pdf.pageCount - 1, i + 1))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-35"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Quick canvas helper bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                  <span>
                    Drag across any text to blackout. Tap a box to delete it.
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={boxes.length === 0}
                    onClick={handleUndo}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Undo2 className="h-3 w-3" />
                    Undo
                  </button>
                  <button
                    type="button"
                    disabled={pageBoxes.length === 0}
                    onClick={handleClearPage}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Eraser className="h-3 w-3" />
                    Clear page
                  </button>
                  <button
                    type="button"
                    disabled={boxes.length === 0}
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" />
                    All
                  </button>
                </div>
              </div>

              {notice && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {notice}
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <PageCanvas
                doc={pdf.doc}
                pageIndex={pageIndex}
                boxes={pageBoxes}
                selectedId={selectedId}
                fill={fill}
                grayscalePreview={grayscale}
                onSelectBox={setSelectedId}
                onAddBox={handleAddManualBox}
                onDeleteBox={handleDeleteBox}
              />
            </section>

            {/* Right Column: Controls */}
            <aside className="flex flex-col gap-4">
              {/* Auto-detect PII Panel */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
                    <ScanSearch className="h-4 w-4 text-emerald-600" />
                    1. True Redaction
                  </h2>
                  <span className="mono-num rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {boxes.length} box{boxes.length === 1 ? '' : 'es'}
                  </span>
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Auto-detect sensitive info across all pages, then double-check visually.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['email', 'Emails'],
                      ['phone', 'Phone numbers'],
                      ['ssn', 'SSN / Tax ID'],
                      ['card', 'Card numbers'],
                    ] as Array<[keyof DetectionRuleState, string]>
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                        rules[key]
                          ? 'border-slate-900 bg-slate-950 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={rules[key]}
                        onChange={(e) => setRules((prev) => ({ ...prev, [key]: e.target.checked }))}
                        className="sr-only"
                      />
                      <span
                        className={`h-2 w-2 rounded-full ${rules[key] ? 'bg-emerald-400' : 'bg-slate-300'}`}
                      />
                      {label}
                    </label>
                  ))}
                </div>

                <div className="mt-3">
                  <label htmlFor="keywords" className="block text-[11px] font-semibold text-slate-600">
                    Custom words or IDs (comma-separated)
                  </label>
                  <input
                    id="keywords"
                    type="text"
                    value={keywordsInput}
                    onChange={(e) => setKeywordsInput(e.target.value)}
                    placeholder="e.g. Alex Morgan, ACCT-9921"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => void handleAutoDetect()}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-900 bg-white px-3 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <ScanSearch className="h-3.5 w-3.5" />
                  {scanning ? 'Scanning all pages...' : 'Auto-detect PII (Local)'}
                </button>

                {/* Fill Color */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs font-medium text-slate-600">Bar color</span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setFill('black')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        fill === 'black' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Black
                    </button>
                    <button
                      type="button"
                      onClick={() => setFill('white')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        fill === 'white' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      White
                    </button>
                  </div>
                </div>
              </div>

              {/* Exact-KB Compressor Panel */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
                  <Shrink className="h-4 w-4 text-emerald-600" />
                  2. Exact-KB Compression
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Pick a portal limit. HushDoc tunes DPI & JPEG quality automatically.
                </p>

                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {TARGET_PRESETS.map((preset) => {
                    const active = !customKB.trim() && targetKB === preset.kb
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setCustomKB('')
                          setTargetKB(preset.kb)
                          invalidateResult()
                        }}
                        className={`rounded-lg border px-2 py-2 text-center transition ${
                          active
                            ? 'border-slate-950 bg-slate-950 text-white'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="mono-num text-xs font-bold">{preset.label}</div>
                        <div className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                          {preset.hint}
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={30}
                    max={50000}
                    inputMode="numeric"
                    value={customKB}
                    onChange={(e) => {
                      setCustomKB(e.target.value)
                      invalidateResult()
                    }}
                    placeholder="Custom limit (KB)"
                    className="mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
                  />
                  <span className="text-xs font-semibold text-slate-500">KB</span>
                </div>

                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                  <label className="flex cursor-pointer items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">Grayscale (smaller scans)</span>
                    <input
                      type="checkbox"
                      checked={grayscale}
                      onChange={(e) => {
                        setGrayscale(e.target.checked)
                        invalidateResult()
                      }}
                      className="h-4 w-4 accent-slate-950"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Strip hidden metadata
                      {pdf.meta.hasSensitiveMeta && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          found
                        </span>
                      )}
                    </span>
                    <input
                      type="checkbox"
                      checked={stripMetadata}
                      onChange={(e) => {
                        setStripMetadata(e.target.checked)
                        invalidateResult()
                      }}
                      className="h-4 w-4 accent-slate-950"
                    />
                  </label>
                </div>

                {pdf.meta.hasSensitiveMeta && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
                    Hidden fields detected:{' '}
                    {[pdf.meta.author && 'Author', pdf.meta.title && 'Title', pdf.meta.subject && 'Subject', pdf.meta.creator && 'Creator']
                      .filter(Boolean)
                      .join(', ')}
                    .
                  </p>
                )}
              </div>

              {/* Export Action & Result */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleExport()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {exporting
                    ? 'Flattening & Verifying...'
                    : boxes.length > 0
                      ? 'Flatten Redact & Export PDF'
                      : 'Compress & Export Clean PDF'}
                </button>

                {exporting && progress && (
                  <p className="mt-2.5 text-center text-[11px] font-medium text-slate-600">
                    {progress.message}
                  </p>
                )}

                {result && (
                  <div className="mt-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                        {result.targetMet ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        )}
                        {result.targetMet ? 'Ready to download' : 'Smallest possible reached'}
                      </div>
                      <span className="mono-num text-[10px] font-semibold text-slate-500">
                        {(result.elapsedMs / 1000).toFixed(1)}s
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                        <div className="text-[10px] text-slate-500">Output Size</div>
                        <div className="mono-num text-sm font-bold text-slate-950">
                          {formatBytes(result.outputBytes)}
                        </div>
                        <div className="mono-num text-[10px] text-slate-500">
                          from {formatBytes(result.originalBytes)}
                          {result.savedPercent > 0 ? ` (-${result.savedPercent}%)` : ''}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                        <div className="text-[10px] text-slate-500">Redactions</div>
                        <div className="text-sm font-bold text-slate-950">
                          {result.redactionCount} box{result.redactionCount === 1 ? '' : 'es'}
                        </div>
                        <div className="text-[10px] text-emerald-700">
                          {result.metadataStripped ? 'Flattened • Wiped' : 'Flattened pixels'}
                        </div>
                      </div>
                    </div>

                    {result.verification && (
                      <div
                        className={`flex items-start gap-2 rounded-lg px-2.5 py-2 text-[11px] font-medium ${
                          result.verification.passed
                            ? 'bg-emerald-100/80 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {result.verification.passed ? (
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                        ) : (
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                        )}
                        <span>
                          {result.verification.passed
                            ? `Verified: 0 hidden text chars • 0 personal metadata fields across ${result.verification.pageCount} page${result.verification.pageCount === 1 ? '' : 's'}.`
                            : `Audit note: ${result.verification.hiddenChars} text chars, meta: ${result.verification.remainingMetaFields.join(', ') || 'none'}.`}
                        </span>
                      </div>
                    )}

                    {!result.targetMet && result.targetKB && (
                      <p className="text-[11px] leading-snug text-amber-800">
                        Could not fit under {result.targetKB} KB even at {Math.round(result.qualityUsed * 100)}% quality
                        ({Math.round(result.scaleUsed * 72)} DPI). Try turning on <strong>Grayscale</strong>.
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download {result.fileName.length > 26 ? 'Clean PDF' : result.fileName}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Close file & wipe memory
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-center text-[11px] text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <span>
            <strong>HushDoc</strong> — Free local-first PDF utility. Zero uploads, zero accounts, zero tracking.
          </span>
          <span>
            Always inspect the downloaded PDF before submitting sensitive documents.
          </span>
        </div>
      </footer>
      <DebugOverlay />
    </div>
  )
}
