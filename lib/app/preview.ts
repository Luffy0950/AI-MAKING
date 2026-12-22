import type { PreviewLanguage } from './schema';

/**
 * The preview iframe's sandbox. Never add allow-same-origin: without it the
 * frame has an opaque origin and cannot read B-AI's cookies or storage, or
 * call B-AI's APIs as the signed-in user.
 */
export const PREVIEW_SANDBOX = 'allow-scripts allow-modals allow-forms';

/** Pyodide release loaded from jsDelivr for Python previews. */
export const PYODIDE_VERSION = '314.0.8';

const LOADING = 'Loading Python… (first time takes a moment)';
const OFFLINE = 'Python preview needs internet the first time. Check your connection and press Run again.';

/**
 * A JavaScript string literal for embedding inside <script>. Escaping every "<"
 * means user code can never contain "</script>" or "<!--" as far as the HTML
 * parser is concerned.
 */
const jsString = (s: string) => JSON.stringify(s).replace(/</g, '\\u003c');

const CONSOLE_HEAD = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{margin:0;background:#18181b;color:#e4e4e7;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
#out{margin:0;padding:10px 12px;white-space:pre-wrap;word-break:break-word}
.err{color:#f87171}.muted{color:#a1a1aa}
</style></head><body><pre id="out"></pre>
<script>
const outEl = document.getElementById('out');
function out(text, cls) {
  const line = document.createElement('div');
  if (cls) line.className = cls;
  line.textContent = text;
  outEl.appendChild(line);
  return line;
}
function show(v) {
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v); } catch { return String(v); }
}
</script>`;

function javascriptDoc(code: string): string {
  return `${CONSOLE_HEAD}
<script>
for (const level of ['log', 'info', 'warn', 'error']) {
  console[level] = (...args) => out(args.map(show).join(' '), level === 'error' || level === 'warn' ? 'err' : '');
}
window.addEventListener('error', (e) => out('Error: ' + (e.error && e.error.message ? e.error.message : e.message), 'err'));
window.addEventListener('unhandledrejection', (e) => out('Error: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)), 'err'));
const userScript = document.createElement('script');
userScript.textContent = ${jsString(code)};
document.body.appendChild(userScript);
</script></body></html>`;
}

function pythonDoc(code: string): string {
  return `${CONSOLE_HEAD}
<script>const loadingLine = out(${jsString(LOADING)}, 'muted');</script>
<script src="https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js"></script>
<script>
(async () => {
  const code = ${jsString(code)};
  let py;
  try {
    if (typeof loadPyodide !== 'function') throw new Error('offline');
    py = await loadPyodide();
  } catch {
    loadingLine.remove();
    out(${jsString(OFFLINE)}, 'err');
    return;
  }
  loadingLine.remove();
  // Characters printed since the last newline: shown as the prompt text when input() asks.
  let pending = '';
  const decoder = new TextDecoder();
  py.setStdout({
    // Bytes, decoded as UTF-8 so letters like ñ survive.
    write: (bytes) => {
      const lines = (pending + decoder.decode(bytes, { stream: true })).split('\\n');
      pending = lines.pop();
      for (const line of lines) out(line);
      return bytes.length;
    },
  });
  py.setStderr({ batched: (s) => out(s, 'err') });
  py.setStdin({
    stdin: () => {
      const answer = prompt(pending || 'Input') ?? '';
      out(pending + answer);
      pending = '';
      return answer;
    },
  });
  try {
    await py.loadPackagesFromImports(code);
    py.runPython(code);
  } catch (e) {
    out(String(e && e.message ? e.message : e), 'err');
  }
  if (pending) out(pending);
})();
</script></body></html>`;
}

/** The srcdoc for a sandboxed preview of one app file. */
export function buildPreviewDoc(language: PreviewLanguage, code: string): string {
  if (language === 'javascript') return javascriptDoc(code);
  if (language === 'python') return pythonDoc(code);
  if (/<html|<body/i.test(code)) return code;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${code}</body></html>`;
}

/**
 * HTML apps show right away. Console programs (JavaScript, Python) wait for a
 * Run click, so reopening a chat doesn't pop up every program's input() dialogs.
 */
export function startsAutomatically(language: PreviewLanguage): boolean {
  return language === 'html';
}
