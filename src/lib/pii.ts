import type { DetectionCategory, DetectionRuleState, NormalizedRect } from '../types/pdf'

export interface PatternMatch {
  category: Exclude<DetectionCategory, 'manual'>
  start: number
  end: number
  text: string
}

const REGEX_PATTERNS: Array<{
  category: keyof DetectionRuleState
  regex: RegExp
  validator?: (match: string) => boolean
}> = [
  {
    category: 'email',
    regex: /[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,180}\.[A-Z]{2,24}/gi,
  },
  {
    category: 'ssn',
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  {
    category: 'card',
    regex: /\b(?:\d[ -]?){13,19}\b/g,
    validator: (raw) => {
      const digits = raw.replace(/\D/g, '')
      return digits.length >= 13 && digits.length <= 19
    },
  },
  {
    category: 'phone',
    regex: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4}\b|\b0[35789]\d{8}\b/g,
    validator: (raw) => {
      const digits = raw.replace(/\D/g, '')
      return digits.length >= 9 && digits.length <= 15
    },
  },
]

export function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function findSensitiveMatches(
  text: string,
  rules: DetectionRuleState,
  keywords: string[] = [],
): PatternMatch[] {
  if (!text) return []
  // Bound line length to prevent pathological regex CPU spikes on crafted PDFs
  const boundedText = text.length > 4000 ? text.slice(0, 4000) : text
  const matches: PatternMatch[] = []

  for (const entry of REGEX_PATTERNS) {
    if (!rules[entry.category]) continue
    const regex = new RegExp(entry.regex.source, entry.regex.flags)
    let m: RegExpExecArray | null
    while ((m = regex.exec(boundedText)) !== null) {
      const value = m[0]
      if (entry.validator && !entry.validator(value)) continue
      matches.push({
        category: entry.category,
        start: m.index,
        end: m.index + value.length,
        text: value,
      })
      if (m[0].length === 0) regex.lastIndex += 1
    }
  }

  for (const rawKeyword of keywords) {
    const keyword = rawKeyword.trim()
    if (!keyword) continue
    const regex = new RegExp(escapeRegex(keyword), 'gi')
    let m: RegExpExecArray | null
    while ((m = regex.exec(boundedText)) !== null) {
      matches.push({
        category: 'keyword',
        start: m.index,
        end: m.index + m[0].length,
        text: m[0],
      })
      if (m[0].length === 0) regex.lastIndex += 1
    }
  }

  return dedupeMatches(matches)
}

function dedupeMatches(matches: PatternMatch[]): PatternMatch[] {
  const priority: Record<PatternMatch['category'], number> = {
    ssn: 5,
    card: 4,
    email: 3,
    keyword: 2,
    phone: 1,
  }
  const sorted = [...matches].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start
    if (b.end - b.start !== a.end - a.start) return (b.end - b.start) - (a.end - a.start)
    return priority[b.category] - priority[a.category]
  })
  const kept: PatternMatch[] = []
  for (const candidate of sorted) {
    const overlaps = kept.some((existing) => candidate.start < existing.end && candidate.end > existing.start)
    if (!overlaps) kept.push(candidate)
  }
  return kept
}

export function rectsOverlap(a: NormalizedRect, b: NormalizedRect, tolerance = 0.002): boolean {
  return (
    a.x < b.x + b.width + tolerance &&
    a.x + a.width + tolerance > b.x &&
    a.y < b.y + b.height + tolerance &&
    a.y + a.height + tolerance > b.y
  )
}

/** True only when two boxes substantially overlap (prevents dropping adjacent email | phone items). */
export function isDuplicateBox(a: NormalizedRect, b: NormalizedRect): boolean {
  const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  const inter = ix * iy
  const minArea = Math.min(a.width * a.height, b.width * b.height)
  return minArea > 0 && inter / minArea > 0.65
}

export function parseKeywords(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 2)
}

export function maskPreview(label: string): string {
  const trimmed = label.trim()
  if (trimmed.length <= 4) return '••••'
  return `${trimmed.slice(0, 2)}••••${trimmed.slice(-2)}`
}
