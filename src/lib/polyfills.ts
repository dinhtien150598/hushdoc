// Minimal runtime polyfills for iOS Safari / WKWebView < 17.4 (e.g., iPhone XR on iOS 16–17.3).
// pdfjs-dist v6 legacy polyfills ES2025/2026 APIs, but assumes Promise.withResolvers and AbortSignal.any exist.

type PromiseWithResolversFn = <T = unknown>() => {
  promise: Promise<T>
  resolve: (value: T | PromiseLike<T>) => void
  reject: (reason?: unknown) => void
}

const promiseCtor = Promise as typeof Promise & { withResolvers?: PromiseWithResolversFn }
if (typeof promiseCtor.withResolvers !== 'function') {
  promiseCtor.withResolvers = function withResolvers<T = unknown>() {
    let resolve!: (value: T | PromiseLike<T>) => void
    let reject!: (reason?: unknown) => void
    const promise = new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }
}

const abortSignalCtor = (typeof AbortSignal !== 'undefined' ? AbortSignal : null) as
  | (typeof AbortSignal & { any?: (signals: Iterable<AbortSignal>) => AbortSignal })
  | null
if (abortSignalCtor && typeof abortSignalCtor.any !== 'function') {
  abortSignalCtor.any = function any(signals: Iterable<AbortSignal>): AbortSignal {
    const controller = new AbortController()
    const list = Array.from(signals)
    const cleanup: Array<() => void> = []

    const abortNow = (signal: AbortSignal) => {
      if (!controller.signal.aborted) {
        controller.abort(signal.reason)
      }
      for (const fn of cleanup) fn()
      cleanup.length = 0
    }

    for (const signal of list) {
      if (signal.aborted) {
        abortNow(signal)
        return controller.signal
      }
      const onAbort = () => abortNow(signal)
      signal.addEventListener('abort', onAbort, { once: true })
      cleanup.push(() => signal.removeEventListener('abort', onAbort))
    }

    return controller.signal
  }
}

if (typeof Array.prototype.toSpliced !== 'function') {
  Object.defineProperty(Array.prototype, 'toSpliced', {
    configurable: true,
    writable: true,
    value: function toSpliced<T>(this: T[], start?: number, deleteCount?: number, ...items: T[]): T[] {
      const copy = Array.from(this)
      if (arguments.length === 0) return copy
      if (arguments.length === 1) {
        copy.splice(start ?? 0)
      } else {
        copy.splice(start ?? 0, deleteCount ?? 0, ...items)
      }
      return copy
    },
  })
}

if (typeof Array.prototype.findLast !== 'function') {
  Object.defineProperty(Array.prototype, 'findLast', {
    configurable: true,
    writable: true,
    value: function findLast<T>(
      this: T[],
      predicate: (value: T, index: number, obj: T[]) => unknown,
      thisArg?: unknown,
    ): T | undefined {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        const value = this[i]
        if (predicate.call(thisArg, value, i, this)) return value
      }
      return undefined
    },
  })
}

const abProto = ArrayBuffer.prototype as ArrayBuffer & {
  transferToFixedLength?: (newByteLength?: number) => ArrayBuffer
}
if (typeof abProto.transferToFixedLength !== 'function') {
  Object.defineProperty(ArrayBuffer.prototype, 'transferToFixedLength', {
    configurable: true,
    writable: true,
    value: function transferToFixedLength(this: ArrayBuffer, newByteLength?: number): ArrayBuffer {
      const len = newByteLength === undefined ? this.byteLength : Math.max(0, Number(newByteLength) || 0)
      const out = new ArrayBuffer(len)
      new Uint8Array(out).set(new Uint8Array(this, 0, Math.min(this.byteLength, len)))
      return out
    },
  })
}
