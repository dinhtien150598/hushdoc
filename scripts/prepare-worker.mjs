import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const srcWorker = path.join(root, 'node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs')
const outWorker = path.join(root, 'public/pdf.worker.min.mjs')

// Worker runs in its own global scope, so pre-iOS-17.4 polyfills must be prepended directly.
const workerPolyfillHeader = `/* HushDoc pre-iOS-17.4 worker polyfills */
if (typeof Promise.withResolvers !== 'function') {
  Promise.withResolvers = function withResolvers() {
    var resolve, reject;
    var promise = new Promise(function (res, rej) { resolve = res; reject = rej; });
    return { promise: promise, resolve: resolve, reject: reject };
  };
}
if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any !== 'function') {
  AbortSignal.any = function any(signals) {
    var controller = new AbortController();
    var list = Array.from(signals);
    var cleanup = [];
    function abortNow(sig) {
      if (!controller.signal.aborted) controller.abort(sig.reason);
      for (var i = 0; i < cleanup.length; i++) cleanup[i]();
      cleanup.length = 0;
    }
    for (var j = 0; j < list.length; j++) {
      (function (sig) {
        if (sig.aborted) { abortNow(sig); return; }
        var fn = function () { abortNow(sig); };
        sig.addEventListener('abort', fn, { once: true });
        cleanup.push(function () { sig.removeEventListener('abort', fn); });
      })(list[j]);
      if (controller.signal.aborted) return controller.signal;
    }
    return controller.signal;
  };
}
if (typeof Array.prototype.toSpliced !== 'function') {
  Object.defineProperty(Array.prototype, 'toSpliced', {
    configurable: true,
    writable: true,
    value: function toSpliced(start, deleteCount) {
      var copy = Array.from(this);
      var items = Array.prototype.slice.call(arguments, 2);
      if (arguments.length === 0) return copy;
      if (arguments.length === 1) copy.splice(start || 0);
      else copy.splice.apply(copy, [start || 0, deleteCount || 0].concat(items));
      return copy;
    },
  });
}
if (typeof Array.prototype.findLast !== 'function') {
  Object.defineProperty(Array.prototype, 'findLast', {
    configurable: true,
    writable: true,
    value: function findLast(predicate, thisArg) {
      for (var i = this.length - 1; i >= 0; i -= 1) {
        if (predicate.call(thisArg, this[i], i, this)) return this[i];
      }
      return undefined;
    },
  });
}
if (typeof ArrayBuffer !== 'undefined' && typeof ArrayBuffer.prototype.transferToFixedLength !== 'function') {
  Object.defineProperty(ArrayBuffer.prototype, 'transferToFixedLength', {
    configurable: true,
    writable: true,
    value: function transferToFixedLength(newByteLength) {
      var len = newByteLength === undefined ? this.byteLength : Number(newByteLength);
      if (!Number.isFinite(len) || len < 0) len = 0;
      var out = new ArrayBuffer(len);
      new Uint8Array(out).set(new Uint8Array(this, 0, Math.min(this.byteLength, len)));
      return out;
    },
  });
}
`

const workerBody = fs.readFileSync(srcWorker, 'utf8')
fs.writeFileSync(outWorker, workerPolyfillHeader + workerBody, 'utf8')

// Copy local CMaps + standard fonts so Unicode/Vietnamese/CJK PDFs render offline with zero CDN calls
const copyDir = (src, dest) => {
  fs.rmSync(dest, { recursive: true, force: true })
  fs.cpSync(src, dest, { recursive: true })
}
copyDir(path.join(root, 'node_modules/pdfjs-dist/cmaps'), path.join(root, 'public/pdfjs/cmaps'))
copyDir(path.join(root, 'node_modules/pdfjs-dist/standard_fonts'), path.join(root, 'public/pdfjs/standard_fonts'))

console.log(`Prepared polyfilled pdf.worker.min.mjs (${Math.round((workerPolyfillHeader.length + workerBody.length) / 1024)} KB) + local cmaps & standard_fonts.`)
