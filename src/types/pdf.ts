export type DetectionCategory = 'email' | 'phone' | 'ssn' | 'card' | 'keyword' | 'manual'

export type RedactionFill = 'black' | 'white'

export interface NormalizedRect {
  /** Normalized horizontal start (0..1 of page width) */
  x: number
  /** Normalized vertical start from top (0..1 of page height) */
  y: number
  /** Normalized width (0..1 of page width) */
  width: number
  /** Normalized height (0..1 of page height) */
  height: number
}

export interface RedactionBox extends NormalizedRect {
  id: string
  pageIndex: number
  category: DetectionCategory
  label?: string
}

export interface DetectionRuleState {
  email: boolean
  phone: boolean
  ssn: boolean
  card: boolean
}

export interface ExportOptions {
  targetKB: number | null
  grayscale: boolean
  fill: RedactionFill
  stripMetadata: boolean
  maxScale?: number
}

export interface ExportProgress {
  stage: 'rendering' | 'compressing' | 'packaging' | 'done'
  current: number
  total: number
  message: string
}

export interface VerificationReport {
  hiddenChars: number
  remainingMetaFields: string[]
  pageCount: number
  passed: boolean
  checkedAt: number
}

export interface ExportResult {
  blob: Blob
  fileName: string
  originalBytes: number
  outputBytes: number
  savedPercent: number
  targetKB: number | null
  targetMet: boolean
  qualityUsed: number
  scaleUsed: number
  pageCount: number
  redactionCount: number
  metadataStripped: boolean
  elapsedMs: number
  verification?: VerificationReport
}

export interface PdfMetaSummary {
  title: string
  author: string
  creator: string
  producer: string
  subject: string
  hasSensitiveMeta: boolean
}
