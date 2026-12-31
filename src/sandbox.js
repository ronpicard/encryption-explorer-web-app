/**
 * Runs visitor-edited code without trusting it.
 *
 * page -> hidden iframe (sandbox="allow-scripts": opaque origin, no cookies, storage or DOM access;
 * CSP default-src 'none': no network) -> Worker (never blocks the page) -> terminated at the deadline.
 */
export const TIME_LIMIT_MS = 2000
export const MAX_LINES = 200
export const MAX_CHARS = 12000

/** Readable one-line form of a logged value. Also shipped into the worker, so it must stay self-contained. */
export function format(value, depth = 0) {
  if (typeof value === 'string') return depth ? JSON.stringify(value) : value
  if (typeof value === 'bigint') return value + 'n'
  if (typeof value === 'function') return '[function ' + (value.name || 'anonymous') + ']'
  if (value === null || typeof value !== 'object') return String(value)
  if (Object.prototype.toString.call(value) === '[object Error]') return value.name + ': ' + value.message
  if (depth > 3) return '…'
  if (Array.isArray(value) || ArrayBuffer.isView(value)) {
    const items = Array.from(value).slice(0, 100)
    return '[' + items.map((v) => format(v, depth + 1)).join(', ') + (value.length > 100 ? ', …' : '') + ']'
  }
  const entries = Object.entries(value).slice(0, 40)
  return '{ ' + entries.map(([k, v]) => k + ': ' + format(v, depth + 1)).join(', ') + ' }'
}

const workerSource = () => `
const format = ${format.toString()};
const post = self.postMessage.bind(self);
let lines = 0, chars = 0, full = false;
const print = (kind, args) => {
  if (full) return;
  let text;
  try { text = args.map((a) => format(a)).join(' '); } catch { text = '[unprintable value]'; }
  lines++; chars += text.length;
  if (lines > ${MAX_LINES} || chars > ${MAX_CHARS}) { full = true; text = 'Output stopped here: too much to show.'; }
  post({ kind, text: text.slice(0, ${MAX_CHARS}) });
};
self.console = Object.fromEntries(['log', 'info', 'debug', 'warn', 'error'].map((k) => [k, (...a) => print(k === 'error' ? 'error' : 'log', a)]));
self.onmessage = (event) => {
  self.onmessage = null;
  try {
    const value = (0, eval)(event.data);
    if (value !== undefined) print('value', [value]);
  } catch (error) { print('error', [error]); }
  post({ kind: 'done' });
};`

/** The iframe owns the deadline, so even a worker stuck in a loop is stopped. */
export function sandboxDocument() {
  const script = `
const source = ${JSON.stringify(workerSource())};
let worker, timer, sent;
const send = (m) => parent.postMessage(m, '*');
const stop = () => { clearTimeout(timer); if (worker) worker.terminate(); worker = null; };
addEventListener('message', (event) => {
  if (event.source !== parent) return;
  stop();
  const id = event.data.id;
  try {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const w = worker = new Worker(url);
    URL.revokeObjectURL(url);
    timer = setTimeout(() => { if (worker === w) { stop(); send({ id, kind: 'timeout' }); } }, ${TIME_LIMIT_MS});
    sent = 0;
    w.onmessage = (e) => { if (worker !== w) return; if (++sent > ${MAX_LINES + 20}) { stop(); return send({ id, kind: 'done' }); } send({ id, kind: e.data.kind, text: e.data.text }); if (e.data.kind === 'done') stop(); };
    w.onerror = (e) => { if (worker !== w) return; e.preventDefault(); send({ id, kind: 'error', text: e.message || 'The program failed.' }); stop(); send({ id, kind: 'done' }); };
    w.postMessage(event.data.code);
  } catch (error) { send({ id, kind: 'error', text: 'This browser blocked the sandbox: ' + error.message }); send({ id, kind: 'done' }); }
});
send({ kind: 'ready' });`.replace(/<\/script/gi, '<\\/script')
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"><script>${script}</script>`
}

/** Creates the sandbox. `run(code)` resolves with { lines, status }; a new run cancels the previous one. */
export function createSandbox(doc = document) {
  const frame = doc.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.title = 'Code sandbox'
  frame.style.display = 'none'
  frame.srcdoc = sandboxDocument()
  let current = null
  let id = 0
  let ready
  const whenReady = new Promise((resolve) => (ready = resolve))
  const onMessage = ({ source, data }) => {
    if (source !== frame.contentWindow || !data) return
    if (data.kind === 'ready') return ready()
    if (!current || data.id !== current.id) return
    if (data.kind === 'done' || data.kind === 'timeout') return current.finish(data.kind)
    // The sandbox is untrusted: accept text only, and enforce the caps again here.
    if (current.lines.length <= MAX_LINES)
      current.lines.push({ kind: ['value', 'error'].includes(data.kind) ? data.kind : 'log', text: String(data.text).slice(0, MAX_CHARS) })
  }
  doc.defaultView.addEventListener('message', onMessage)
  doc.body.append(frame)
  return {
    run(code) {
      current?.finish('cancelled')
      return new Promise((resolve) => {
        const job = { id: ++id, lines: [] }
        const guard = setTimeout(() => job.finish('timeout'), TIME_LIMIT_MS + 1500)
        job.finish = (status) => {
          clearTimeout(guard)
          if (current === job) current = null
          resolve({ status, lines: job.lines })
        }
        current = job
        whenReady.then(() => current === job && frame.contentWindow?.postMessage({ id: job.id, code }, '*'))
      })
    },
    destroy() {
      current?.finish('cancelled')
      doc.defaultView.removeEventListener('message', onMessage)
      frame.remove()
    },
  }
}
