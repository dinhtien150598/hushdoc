import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import type { TextItem } from 'pdfjs-dist/types/src/display/api'
import { PDFDocument } from 'pdf-lib'
import type {
  DetectionRuleState,
  ExportOptions,
  ExportProgress,
  ExportResult,
  PdfMetaSummary,
  RedactionBox,
  RedactionFill,
  VerificationReport,
} from '../types/pdf'
import { buildOutputFileName, clamp, createId } from './format'
import { findSensitiveMatches, isDuplicateBox, maskPreview } from './pii'

pdfjsLib.GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs?v=6.5.438-p2`

const DEBUG_PARAMS =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()
const DEBUG_ENABLED = DEBUG_PARAMS.get('debug') === '1'

function dbg(message: string): void {
  if (!DEBUG_ENABLED || typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('hushdoc-debug', { detail: message }))
}

export interface LoadedPdf {
  doc: PDFDocumentProxy
  loadingTask: PDFDocumentLoadingTask
  bytes: Uint8Array
  pageCount: number
  meta: PdfMetaSummary
}

export async function loadPdfFromBytes(rawBytes: Uint8Array): Promise<LoadedPdf> {
  // Clone bytes because pdf.js transfers/detaches the ArrayBuffer sent to the worker
  const savedCopy = rawBytes.slice()
  const workerCopy = rawBytes.slice()

  const useDisableFontFace = DEBUG_PARAMS.get('ff') === '1' ? false : true
  const useSysFonts = DEBUG_PARAMS.get('sys') === '1' ? true : false
  const useOffscreen = DEBUG_PARAMS.get('osc') === '0' ? false : undefined

  const loadingTask = pdfjsLib.getDocument({
    data: workerCopy,
    cMapUrl: `${import.meta.env.BASE_URL}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`,
    // Render glyphs via built-in JS path commands so iOS WKWebView/CoreText never drops embedded fonts
    disableFontFace: useDisableFontFace,
    useSystemFonts: useSysFonts,
    ...(useOffscreen === false
      ? { isOffscreenCanvasSupported: false, isImageDecoderSupported: false, enableHWA: false }
      : {}),
    verbosity: DEBUG_ENABLED ? pdfjsLib.VerbosityLevel.INFOS : pdfjsLib.VerbosityLevel.ERRORS,
  })
  if (DEBUG_ENABLED) {
    dbg(`opts ff=${!useDisableFontFace ? 'on' : 'off'} sys=${useSysFonts} osc=${useOffscreen !== false}`)
  }
  let doc: PDFDocumentProxy
  try {
    doc = await loadingTask.promise
  } catch (err) {
    await loadingTask.destroy().catch(() => {})
    const errName = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
    if (errName === 'PasswordException') {
      throw new Error('This PDF is password-protected. Please unlock it before opening in HushDoc.')
    }
    if (errName === 'InvalidPDFException') {
      throw new Error('This PDF appears corrupted or unreadable. Please try exporting a fresh copy.')
    }
    throw err
  }

  if (doc.numPages > 100) {
    await loadingTask.destroy().catch(() => {})
    throw new Error('This PDF has more than 100 pages. For browser stability, please split it into smaller files.')
  }

  let meta: PdfMetaSummary = {
    title: '',
    author: '',
    creator: '',
    producer: '',
    subject: '',
    hasSensitiveMeta: false,
  }

  try {
    const metadata = await doc.getMetadata()
    const info = (metadata?.info ?? {}) as Record<string, unknown>
    const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
    meta = {
      title: str(info.Title),
      author: str(info.Author),
      creator: str(info.Creator),
      producer: str(info.Producer),
      subject: str(info.Subject),
      hasSensitiveMeta: Boolean(str(info.Author) || str(info.Title) || str(info.Subject) || str(info.Creator)),
    }
  } catch {
    // Metadata reading is optional; ignore malformed metadata blocks
  }

  return {
    doc,
    loadingTask,
    bytes: savedCopy,
    pageCount: doc.numPages,
    meta,
  }
}

export async function renderPageToCanvas(
  doc: PDFDocumentProxy,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  scale: number,
): Promise<{ width: number; height: number }> {
  const page = await doc.getPage(pageIndex + 1)
  const viewport = page.getViewport({ scale })
  canvas.width = Math.max(1, Math.round(viewport.width))
  canvas.height = Math.max(1, Math.round(viewport.height))

  const ctx = canvas.getContext('2d', DEBUG_PARAMS.get('alpha') === '1' ? undefined : { alpha: false })
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context.')
  }
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  await page.render({ canvas, viewport }).promise
  if (DEBUG_ENABLED) {
    try {
      const tc = await page.getTextContent()
      const ops = await page.getOperatorList()
      const counts: Record<string, number> = {}
      const opNames: Record<number, string> = {
        [pdfjsLib.OPS.beginText]: 'BT',
        [pdfjsLib.OPS.setFont]: 'Tf',
        [pdfjsLib.OPS.showText]: 'Tj',
        [pdfjsLib.OPS.showSpacedText]: 'TJ',
        [pdfjsLib.OPS.paintImageXObject]: 'Img',
        [pdfjsLib.OPS.paintFormXObjectBegin]: 'Form',
        [pdfjsLib.OPS.beginGroup]: 'Grp',
      }
      for (const fn of ops.fnArray) {
        const label = opNames[fn]
        if (label) counts[label] = (counts[label] || 0) + 1
      }
      const fontKeys = Object.keys((tc.styles ?? {}) as Record<string, unknown>).slice(0, 4)
      const fontStats = fontKeys.map((k) => {
        try {
          const fo = page.commonObjs.get(k) as {
            missingFile?: boolean
            disableFontFace?: boolean
            isType3Font?: boolean
            mimetype?: string
            data?: { length?: number }
            black?: boolean
          } | null
          return `${k}:miss=${Boolean(fo?.missingFile)},df=${Boolean(fo?.disableFontFace)},t3=${Boolean(fo?.isType3Font)},len=${fo?.data?.length ?? 0}`
        } catch {
          return `${k}:unloaded`
        }
      })
      const annots = await page.getAnnotations().catch(() => [])
      dbg(`p${pageIndex + 1} ${canvas.width}x${canvas.height} items=${tc.items.length} ann=${annots.length} ops=${JSON.stringify(counts)}`)
      dbg(`fonts ${fontStats.join(' | ')}`)
    } catch (err) {
      dbg(`p${pageIndex + 1} dbgErr=${String(err)}`)
    }
  }
  return { width: canvas.width, height: canvas.height }
}

interface PositionedSpan {
  str: string
  start: number
  end: number
  startX: number
  startY: number
  endX: number
  endY: number
  left: number
  right: number
  top: number
  bottom: number
  vertical: boolean
  fontFamily: string
  isBold: boolean
  fontSize: number
}

interface LineBucket {
  axisKey: number
  vertical: boolean
  items: Array<{
    str: string
    startX: number
    startY: number
    endX: number
    endY: number
    left: number
    right: number
    top: number
    bottom: number
    vertical: boolean
    fontFamily: string
    isBold: boolean
    fontSize: number
  }>
}

let measureCanvasCtx: CanvasRenderingContext2D | null = null

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null
  if (!measureCanvasCtx) {
    measureCanvasCtx = document.createElement('canvas').getContext('2d')
  }
  return measureCanvasCtx
}

function measureSubstringFraction(
  str: string,
  index: number,
  fontSize: number,
  fontFamily: string,
  isBold: boolean,
): number {
  if (index <= 0) return 0
  if (index >= str.length) return 1
  const ctx = getMeasureCtx()
  if (!ctx) return index / Math.max(1, str.length)
  ctx.font = `${isBold ? '700' : '400'} ${Math.max(8, fontSize)}px ${fontFamily}`
  const total = ctx.measureText(str).width
  if (!total || !Number.isFinite(total)) return index / Math.max(1, str.length)
  return clamp(ctx.measureText(str.slice(0, index)).width / total, 0, 1)
}

function resolveFontSpec(
  rawFontName: string | undefined,
  styles: Record<string, { fontFamily?: string }> | undefined,
): { fontFamily: string; isBold: boolean } {
  const familyHint = (rawFontName && styles?.[rawFontName]?.fontFamily) || rawFontName || 'sans-serif'
  const lower = `${rawFontName ?? ''} ${familyHint}`.toLowerCase()
  const isBold = /bold|black|heavy|semibold|demi/.test(lower)
  let fallback = 'Helvetica, Arial, sans-serif'
  if (/courier|mono|consolas|code/.test(lower)) {
    fallback = 'ui-monospace, "Courier New", monospace'
  } else if (/times|serif|georgia|palatino/.test(lower) && !/sans/.test(lower)) {
    fallback = '"Times New Roman", Times, Georgia, serif'
  }
  const safeLoadedFont = rawFontName && /^[a-zA-Z0-9_-]+$/.test(rawFontName) ? `"${rawFontName}", ` : ''
  return { fontFamily: `${safeLoadedFont}${fallback}`, isBold }
}

function isTextItem(item: unknown): item is TextItem {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item
}

export async function detectSensitiveBoxesOnPage(
  doc: PDFDocumentProxy,
  pageIndex: number,
  rules: DetectionRuleState,
  keywords: string[],
): Promise<RedactionBox[]> {
  const page = await doc.getPage(pageIndex + 1)
  const viewport = page.getViewport({ scale: 1 })
  const textContent = await page.getTextContent()

  const lines: LineBucket[] = []

  const styles = (textContent.styles ?? {}) as Record<string, { fontFamily?: string }>

  for (const rawItem of textContent.items) {
    if (!isTextItem(rawItem) || !rawItem.str || !rawItem.str.trim()) continue

    const tx = pdfjsLib.Util.transform(viewport.transform, rawItem.transform)
    const dirLen = Math.hypot(tx[0], tx[1]) || 1
    const ux = tx[0] / dirLen
    const uy = tx[1] / dirLen
    const fontHeight = Math.max(Math.hypot(tx[2], tx[3]), Math.abs(rawItem.height || 0), 8)
    const width = Math.max(Math.abs(rawItem.width || 0), fontHeight * 0.45 * rawItem.str.length)
    const vertical = Math.abs(uy) > Math.abs(ux)

    const startX = tx[4]
    const startY = tx[5]
    const endX = startX + ux * width
    const endY = startY + uy * width

    const upLen = Math.hypot(tx[2], tx[3]) || 1
    // pdfjsLib.Util.transform(viewport.transform, item.transform) already flips Y to viewport coords,
    // so (tx[2], tx[3]) already points toward glyph ascenders (e.g. (0, -f) when rotation = 0).
    const ax = tx[2] / upLen
    const ay = tx[3] / upLen
    const cornersX = [
      startX + ax * fontHeight * 0.92,
      endX + ax * fontHeight * 0.92,
      startX - ax * fontHeight * 0.24,
      endX - ax * fontHeight * 0.24,
    ]
    const cornersY = [
      startY + ay * fontHeight * 0.92,
      endY + ay * fontHeight * 0.92,
      startY - ay * fontHeight * 0.24,
      endY - ay * fontHeight * 0.24,
    ]
    const left = Math.min(...cornersX)
    const right = Math.max(...cornersX)
    const top = Math.min(...cornersY)
    const bottom = Math.max(...cornersY)

    const { fontFamily, isBold } = resolveFontSpec(rawItem.fontName, styles)
    const axisKey = vertical ? startX : startY

    const bucket = lines.find((line) => line.vertical === vertical && Math.abs(line.axisKey - axisKey) <= fontHeight * 0.45)
    const entry = { str: rawItem.str, startX, startY, endX, endY, left, right, top, bottom, vertical, fontFamily, isBold, fontSize: fontHeight }
    if (bucket) {
      bucket.items.push(entry)
    } else {
      lines.push({ axisKey, vertical, items: [entry] })
    }
  }

  const boxes: RedactionBox[] = []

  for (const line of lines) {
    line.items.sort((a, b) => (line.vertical ? a.startY - b.startY : a.startX - b.startX))

    let lineText = ''
    const spans: PositionedSpan[] = []

    for (let i = 0; i < line.items.length; i += 1) {
      const item = line.items[i]
      if (i > 0) {
        const prev = line.items[i - 1]
        const gap = line.vertical ? item.startY - prev.endY : item.startX - prev.endX
        const prevSpanLen = line.vertical ? Math.abs(prev.endY - prev.startY) : Math.abs(prev.endX - prev.startX)
        const approxCharW = Math.max(2, prevSpanLen / Math.max(1, prev.str.length))
        if (Math.abs(gap) > approxCharW * 0.45 && !lineText.endsWith(' ') && !item.str.startsWith(' ')) {
          lineText += ' '
        }
      }
      const start = lineText.length
      lineText += item.str
      const end = lineText.length
      spans.push({
        str: item.str,
        start,
        end,
        startX: item.startX,
        startY: item.startY,
        endX: item.endX,
        endY: item.endY,
        left: item.left,
        right: item.right,
        top: item.top,
        bottom: item.bottom,
        vertical: item.vertical,
        fontFamily: item.fontFamily,
        isBold: item.isBold,
        fontSize: item.fontSize,
      })
    }

    const matches = findSensitiveMatches(lineText, rules, keywords)
    for (const match of matches) {
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity

      for (const span of spans) {
        const overlapStart = Math.max(match.start, span.start)
        const overlapEnd = Math.min(match.end, span.end)
        if (overlapStart >= overlapEnd) continue

        const fracStart = measureSubstringFraction(
          span.str,
          overlapStart - span.start,
          span.fontSize,
          span.fontFamily,
          span.isBold,
        )
        const fracEnd = measureSubstringFraction(
          span.str,
          overlapEnd - span.start,
          span.fontSize,
          span.fontFamily,
          span.isBold,
        )

        if (span.vertical) {
          const segY0 = span.startY + (span.endY - span.startY) * fracStart
          const segY1 = span.startY + (span.endY - span.startY) * fracEnd
          minX = Math.min(minX, span.left)
          maxX = Math.max(maxX, span.right)
          minY = Math.min(minY, segY0, segY1)
          maxY = Math.max(maxY, segY0, segY1)
        } else {
          const segX0 = span.startX + (span.endX - span.startX) * fracStart
          const segX1 = span.startX + (span.endX - span.startX) * fracEnd
          minX = Math.min(minX, segX0, segX1)
          maxX = Math.max(maxX, segX0, segX1)
          minY = Math.min(minY, span.top)
          maxY = Math.max(maxY, span.bottom)
        }
      }

      if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) continue

      const padX = line.vertical ? 1.8 : 4.0
      const padY = line.vertical ? 4.0 : 1.8
      const rect = {
        x: clamp((minX - padX) / viewport.width, 0, 1),
        y: clamp((minY - padY) / viewport.height, 0, 1),
        width: clamp((maxX - minX + padX * 2) / viewport.width, 0.005, 1),
        height: clamp((maxY - minY + padY * 2) / viewport.height, 0.005, 1),
      }
      if (rect.x + rect.width > 1) rect.width = 1 - rect.x
      if (rect.y + rect.height > 1) rect.height = 1 - rect.y

      if (!boxes.some((existing) => isDuplicateBox(existing, rect))) {
        boxes.push({
          id: createId('auto'),
          pageIndex,
          category: match.category,
          label: maskPreview(match.text),
          ...rect,
        })
      }
    }
  }

  return boxes
}

export async function detectSensitiveAcrossDocument(
  doc: PDFDocumentProxy,
  rules: DetectionRuleState,
  keywords: string[],
): Promise<RedactionBox[]> {
  const all: RedactionBox[] = []
  for (let i = 0; i < doc.numPages; i += 1) {
    const pageBoxes = await detectSensitiveBoxesOnPage(doc, i, rules, keywords)
    all.push(...pageBoxes)
  }
  return all
}

function applyGrayscale(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data
  for (let i = 0; i < data.length; i += 4) {
    // Rec. 709 luminance + mild contrast boost so scanned text stays crisp
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    const crisp = lum > 225 ? 255 : lum < 30 ? 0 : lum
    data[i] = crisp
    data[i + 1] = crisp
    data[i + 2] = crisp
  }
  ctx.putImageData(imageData, 0, 0)
}

function paintRedactions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  boxes: RedactionBox[],
  fill: RedactionFill,
): void {
  ctx.fillStyle = fill === 'white' ? '#ffffff' : '#0b0d12'
  for (const box of boxes) {
    const x = Math.floor(box.x * width)
    const y = Math.floor(box.y * height)
    const w = Math.ceil(box.width * width)
    const h = Math.ceil(box.height * height)
    ctx.fillRect(x, y, w, h)
  }
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode PDF page image.'))
          return
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject)
      },
      'image/jpeg',
      clamp(quality, 0.12, 0.95),
    )
  })
}

interface RenderedPageFrame {
  canvas: HTMLCanvasElement
  pageWidthPt: number
  pageHeightPt: number
}

async function assemblePdfFromFrames(
  frames: RenderedPageFrame[],
  quality: number,
  stripMetadata: boolean,
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create()

  if (stripMetadata) {
    outDoc.setTitle('')
    outDoc.setAuthor('')
    outDoc.setSubject('')
    outDoc.setKeywords([])
    outDoc.setCreator('')
    outDoc.setProducer('HushDoc')
    const epoch = new Date(Date.UTC(2020, 0, 1))
    outDoc.setCreationDate(epoch)
    outDoc.setModificationDate(epoch)
  }

  for (const frame of frames) {
    const jpgBytes = await canvasToJpegBytes(frame.canvas, quality)
    const jpgImage = await outDoc.embedJpg(jpgBytes)
    const page = outDoc.addPage([frame.pageWidthPt, frame.pageHeightPt])
    page.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width: frame.pageWidthPt,
      height: frame.pageHeightPt,
    })
  }

  return outDoc.save({ useObjectStreams: true })
}

export async function buildRedactedAndCompressedPdf(
  doc: PDFDocumentProxy,
  originalName: string,
  originalBytes: number,
  boxes: RedactionBox[],
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void,
): Promise<ExportResult> {
  const startedAt = performance.now()
  const pageCount = doc.numPages
  const targetBytes = options.targetKB ? Math.round(options.targetKB * 1024) : null

  // Pick smart descending DPI scales — starts gentler when per-page budget is tight (saves RAM on iPhone XR)
  const kbPerPage = options.targetKB ? options.targetKB / Math.max(1, pageCount) : Infinity
  let scales: number[]
  if (!targetBytes) {
    scales = [options.maxScale ?? 2.0]
  } else if (kbPerPage < 65) {
    scales = [1.0, 0.82, 0.68, 0.56]
  } else if (kbPerPage < 150) {
    scales = [1.45, 1.15, 0.92, 0.72]
  } else {
    scales = [1.85, 1.45, 1.15, 0.9, 0.72]
  }

  const pageSizesPt: Array<{ width: number; height: number }> = []
  for (let i = 0; i < pageCount; i += 1) {
    const page = await doc.getPage(i + 1)
    const vp = page.getViewport({ scale: 1 })
    pageSizesPt.push({ width: vp.width, height: vp.height })
  }

  let bestBytes: Uint8Array | null = null
  let bestQuality = 0.86
  let bestScale = scales[0]
  let smallestBytes: Uint8Array | null = null
  let smallestQuality = 0.18
  let smallestScale = scales[scales.length - 1]

  for (let sIdx = 0; sIdx < scales.length; sIdx += 1) {
    const scale = scales[sIdx]
    const frames: RenderedPageFrame[] = []

    for (let p = 0; p < pageCount; p += 1) {
      onProgress?.({
        stage: 'rendering',
        current: p + 1,
        total: pageCount,
        message: targetBytes
          ? `Flattening page ${p + 1}/${pageCount} at ${Math.round(scale * 72)} DPI...`
          : `Flattening & redacting page ${p + 1}/${pageCount}...`,
      })

      const canvas = document.createElement('canvas')
      await renderPageToCanvas(doc, p, canvas, scale)
      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) throw new Error('Could not acquire 2D canvas context.')

      if (options.grayscale) {
        applyGrayscale(ctx, canvas.width, canvas.height)
      }

      const pageBoxes = boxes.filter((b) => b.pageIndex === p)
      if (pageBoxes.length > 0) {
        paintRedactions(ctx, canvas.width, canvas.height, pageBoxes, options.fill)
      }

      frames.push({
        canvas,
        pageWidthPt: pageSizesPt[p].width,
        pageHeightPt: pageSizesPt[p].height,
      })
    }

    if (!targetBytes) {
      onProgress?.({
        stage: 'packaging',
        current: pageCount,
        total: pageCount,
        message: 'Packaging clean PDF...',
      })
      bestBytes = await assemblePdfFromFrames(frames, 0.86, options.stripMetadata)
      bestQuality = 0.86
      bestScale = scale
      releaseFrames(frames)
      break
    }

    // Binary search highest JPEG quality that satisfies <= targetBytes
    let low = 0.18
    let high = 0.92
    let foundAtScale: { bytes: Uint8Array; quality: number } | null = null

    for (let iter = 0; iter < 6; iter += 1) {
      const q = Number(((low + high) / 2).toFixed(3))
      onProgress?.({
        stage: 'compressing',
        current: iter + 1,
        total: 6,
        message: `Tuning quality (${Math.round(q * 100)}%) to fit ${options.targetKB} KB...`,
      })

      const candidate = await assemblePdfFromFrames(frames, q, options.stripMetadata)

      if (!smallestBytes || candidate.byteLength < smallestBytes.byteLength) {
        smallestBytes = candidate
        smallestQuality = q
        smallestScale = scale
      }

      if (candidate.byteLength <= targetBytes) {
        foundAtScale = { bytes: candidate, quality: q }
        low = q
      } else {
        high = q
      }

      if (high - low < 0.04) break
    }

    // Free canvas backing stores immediately (important on 3 GB RAM devices like iPhone XR)
    releaseFrames(frames)

    if (foundAtScale) {
      bestBytes = foundAtScale.bytes
      bestQuality = foundAtScale.quality
      bestScale = scale
      break
    }
  }

  const finalBytes = bestBytes ?? smallestBytes
  if (!finalBytes) {
    throw new Error('Could not generate output PDF.')
  }

  const outputBytes = finalBytes.byteLength
  const targetMet = targetBytes ? outputBytes <= targetBytes : true
  const savedPercent = originalBytes > 0 ? Math.round(((originalBytes - outputBytes) / originalBytes) * 100) : 0
  const fileName = buildOutputFileName(originalName, boxes.length > 0, Boolean(targetBytes))

  onProgress?.({
    stage: 'done',
    current: 1,
    total: 1,
    message: 'Done — zero bytes uploaded.',
  })

  // Copy into a plain ArrayBuffer-backed Uint8Array for strict BlobPart typing
  const safeBytes = new Uint8Array(finalBytes.byteLength)
  safeBytes.set(finalBytes)

  return {
    blob: new Blob([safeBytes], { type: 'application/pdf' }),
    fileName,
    originalBytes,
    outputBytes,
    savedPercent,
    targetKB: options.targetKB,
    targetMet,
    qualityUsed: bestBytes ? bestQuality : smallestQuality,
    scaleUsed: bestBytes ? bestScale : smallestScale,
    pageCount,
    redactionCount: boxes.length,
    metadataStripped: options.stripMetadata,
    elapsedMs: Math.round(performance.now() - startedAt),
  }
}

function releaseFrames(frames: RenderedPageFrame[]): void {
  for (const frame of frames) {
    frame.canvas.width = 0
    frame.canvas.height = 0
  }
}

/**
 * Re-opens the exported PDF bytes with pdf.js and confirms zero hidden
 * selectable text remains and personal metadata fields were wiped.
 */
export async function verifyCleanPdfBlob(blob: Blob): Promise<VerificationReport> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    cMapUrl: `${import.meta.env.BASE_URL}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`,
  })
  let doc: PDFDocumentProxy
  try {
    doc = await loadingTask.promise
  } catch (err) {
    await loadingTask.destroy().catch(() => {})
    const errName = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
    if (errName === 'PasswordException') {
      throw new Error('This PDF is password-protected. Please unlock it before opening in HushDoc.')
    }
    if (errName === 'InvalidPDFException') {
      throw new Error('This PDF appears corrupted or unreadable. Please try exporting a fresh copy.')
    }
    throw err
  }

  try {
    let hiddenChars = 0
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      for (const item of content.items) {
        if (isTextItem(item) && item.str) {
          hiddenChars += item.str.replace(/\s+/g, '').length
        }
      }
    }

    const remainingMetaFields: string[] = []
    try {
      const metadata = await doc.getMetadata()
      const info = (metadata?.info ?? {}) as Record<string, unknown>
      for (const key of ['Title', 'Author', 'Subject', 'Creator', 'Keywords']) {
        const val = info[key]
        if (typeof val === 'string' && val.trim().length > 0) {
          remainingMetaFields.push(key)
        }
      }
    } catch {
      // Ignore missing/empty metadata blocks
    }

    return {
      hiddenChars,
      remainingMetaFields,
      pageCount: doc.numPages,
      passed: hiddenChars === 0 && remainingMetaFields.length === 0,
      checkedAt: Date.now(),
    }
  } finally {
    await loadingTask.destroy().catch(() => {})
  }
}
