import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { X } from 'lucide-react'
import type { NormalizedRect, RedactionBox, RedactionFill } from '../types/pdf'
import { clamp } from '../lib/format'

interface PageCanvasProps {
  doc: PDFDocumentProxy
  pageIndex: number
  boxes: RedactionBox[]
  selectedId: string | null
  fill: RedactionFill
  grayscalePreview: boolean
  onSelectBox: (id: string | null) => void
  onAddBox: (rect: NormalizedRect) => void
  onDeleteBox: (id: string) => void
}

const CATEGORY_LABEL: Record<RedactionBox['category'], string> = {
  email: 'EMAIL',
  phone: 'PHONE',
  ssn: 'SSN',
  card: 'CARD',
  keyword: 'KEY',
  manual: 'MANUAL',
}

export function PageCanvas({
  doc,
  pageIndex,
  boxes,
  selectedId,
  fill,
  grayscalePreview,
  onSelectBox,
  onAddBox,
  onDeleteBox,
}: PageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [rendering, setRendering] = useState(true)
  const [aspectRatio, setAspectRatio] = useState<number>(595 / 842)
  const [draft, setDraft] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    const canvas = canvasRef.current
    if (!canvas) return

    setRendering(true)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    import('../lib/pdfEngine')
      .then(({ renderPageToCanvas }) => renderPageToCanvas(doc, pageIndex, canvas, Math.min(1.65, 1.15 * dpr)))
      .then(({ width, height }) => {
        if (!cancelled && height > 0) {
          setAspectRatio(width / height)
          setRendering(false)
        }
      })
      .catch(() => {
        if (!cancelled) setRendering(false)
      })

    return () => {
      cancelled = true
    }
  }, [doc, pageIndex])

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const el = overlayRef.current
    if (!el) return { x: 0, y: 0 }
    const rect = el.getBoundingClientRect()
    return {
      x: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      y: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    if ((e.target as HTMLElement).closest('[data-box-control="true"]')) return

    onSelectBox(null)
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getNormalizedPoint(e.clientX, e.clientY)
    setDraft({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y })
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return
    const pt = getNormalizedPoint(e.clientX, e.clientY)
    setDraft((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null))
  }

  const handlePointerUp = () => {
    if (!draft) return
    const x = Math.min(draft.startX, draft.curX)
    const y = Math.min(draft.startY, draft.curY)
    const width = Math.abs(draft.curX - draft.startX)
    const height = Math.abs(draft.curY - draft.startY)
    setDraft(null)

    if (width >= 0.012 && height >= 0.008) {
      onAddBox({ x, y, width, height })
    }
  }

  const draftRect: NormalizedRect | null = draft
    ? {
        x: Math.min(draft.startX, draft.curX),
        y: Math.min(draft.startY, draft.curY),
        width: Math.abs(draft.curX - draft.startX),
        height: Math.abs(draft.curY - draft.startY),
      }
    : null

  return (
    <div className="paper-stage flex w-full items-start justify-center overflow-auto rounded-2xl border border-slate-200 p-3 sm:p-6">
      <div
        className="relative w-full max-w-[740px] select-none overflow-hidden rounded-lg bg-white shadow-[0_8px_30px_rgba(15,23,42,0.12)] ring-1 ring-slate-200"
        style={{ aspectRatio: String(aspectRatio) }}
      >
        <canvas
          ref={canvasRef}
          className={`block h-full w-full transition ${grayscalePreview ? 'grayscale contrast-110' : ''} ${
            rendering ? 'opacity-40' : 'opacity-100'
          }`}
        />

        {rendering && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-slate-950/80 px-3 py-1 text-xs font-medium text-white">
              Rendering page {pageIndex + 1}...
            </span>
          </div>
        )}

        <div
          ref={overlayRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => setDraft(null)}
          style={{ touchAction: 'none' }}
          className="absolute inset-0 cursor-crosshair"
          aria-label="Drag across text to add a redaction box"
        >
          {boxes.map((box) => {
            const isSelected = box.id === selectedId
            const isWhite = fill === 'white'
            return (
              <div
                key={box.id}
                data-box-control="true"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectBox(isSelected ? null : box.id)
                }}
                style={{
                  left: `${box.x * 100}%`,
                  top: `${box.y * 100}%`,
                  width: `${box.width * 100}%`,
                  height: `${box.height * 100}%`,
                }}
                className={`group absolute rounded-[2px] transition ${
                  isWhite
                    ? 'bg-white ring-1 ring-slate-400/90'
                    : 'bg-[#0b0d12]'
                } ${isSelected ? 'z-20 ring-2 ring-emerald-500 ring-offset-1' : 'z-10 hover:ring-2 hover:ring-emerald-400/80'}`}
              >
                <span
                  className={`pointer-events-none absolute -top-4 left-0 rounded px-1 py-0 text-[9px] font-bold tracking-wide text-white transition ${
                    isSelected ? 'bg-emerald-600 opacity-100' : 'bg-slate-800/90 opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {CATEGORY_LABEL[box.category]}
                </span>
                <button
                  type="button"
                  data-box-control="true"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteBox(box.id)
                  }}
                  title="Remove redaction"
                  className={`absolute -right-3 -top-3 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow transition sm:-right-2.5 sm:-top-2.5 sm:h-5 sm:w-5 ${
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )
          })}

          {draftRect && (
            <div
              style={{
                left: `${draftRect.x * 100}%`,
                top: `${draftRect.y * 100}%`,
                width: `${draftRect.width * 100}%`,
                height: `${draftRect.height * 100}%`,
              }}
              className="pointer-events-none absolute z-30 rounded-[2px] border-2 border-emerald-500 bg-slate-950/55"
            />
          )}
        </div>
      </div>
    </div>
  )
}
