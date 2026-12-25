export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function buildOutputFileName(originalName: string, hadRedactions: boolean, compressed: boolean): string {
  const cleanBase = originalName.replace(/\.pdf$/i, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'document'
  const tags: string[] = []
  if (hadRedactions) tags.push('redacted')
  if (compressed) tags.push('compressed')
  if (tags.length === 0) tags.push('clean')
  return `${cleanBase}-${tags.join('-')}-hushdoc.pdf`
}

export function createId(prefix = 'r'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}
