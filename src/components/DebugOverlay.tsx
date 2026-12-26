import { useEffect, useState } from 'react'

export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('debug') === '1'
}

export function DebugOverlay() {
  const enabled = isDebugMode()
  const [logs, setLogs] = useState<string[]>([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!enabled) return

    const push = (tag: string, msg: string) => {
      const clean = msg.replace(/\s+/g, ' ').slice(0, 220)
      setLogs((prev) => [...prev.slice(-40), `[${tag}] ${clean}`])
    }

    push('BOOT', `v11 ua=${navigator.userAgent.slice(0, 90)}`)
    push('API', `withResolvers=${typeof (Promise as { withResolvers?: unknown }).withResolvers} offscreen=${typeof OffscreenCanvas} fontFace=${typeof FontFace}`)

    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => push('CACHE', keys.join(', ') || '(empty)'))
        .catch((err) => push('CACHE_ERR', String(err)))
    }

    const origWarn = console.warn
    const origError = console.error
    console.warn = (...args: unknown[]) => {
      push('WARN', args.map(String).join(' '))
      origWarn.apply(console, args)
    }
    console.error = (...args: unknown[]) => {
      push('ERR', args.map(String).join(' '))
      origError.apply(console, args)
    }

    const onError = (e: ErrorEvent) => push('WIN_ERR', `${e.message} @ ${e.filename}:${e.lineno}`)
    const onRejection = (e: PromiseRejectionEvent) => push('REJ', String(e.reason))
    const onCsp = (e: SecurityPolicyViolationEvent) =>
      push('CSP', `${e.violatedDirective} blocked=${e.blockedURI.slice(0, 60)}`)
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      if (detail) push('PDF', detail)
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    window.addEventListener('securitypolicyviolation', onCsp)
    window.addEventListener('hushdoc-debug', onCustom)

    return () => {
      console.warn = origWarn
      console.error = origError
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
      window.removeEventListener('securitypolicyviolation', onCsp)
      window.removeEventListener('hushdoc-debug', onCustom)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div className="fixed inset-x-2 bottom-2 z-50 max-h-[42vh] overflow-auto rounded-xl border border-amber-400 bg-slate-950/95 p-2.5 font-mono text-[10px] leading-snug text-amber-100 shadow-2xl">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-700 pb-1">
        <span className="font-bold text-amber-300">HushDoc Debug (local only)</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(logs.join('\n')).catch(() => {})
              setCopied(true)
              setTimeout(() => setCopied(false), 1200)
            }}
            className="rounded bg-amber-400 px-2 py-0.5 font-semibold text-slate-950"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => setLogs([])}
            className="rounded bg-slate-700 px-2 py-0.5 font-semibold text-white"
          >
            Clear
          </button>
        </div>
      </div>
      {logs.map((line, i) => (
        <div key={i} className="break-words border-b border-slate-800/70 py-0.5">
          {line}
        </div>
      ))}
    </div>
  )
}
