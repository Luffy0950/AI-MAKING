import { parse, type Node } from 'acorn';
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

/** How long code may run without a break (an answered prompt, or the end of the task) before it's stopped. */
export const LOOP_LIMIT_MS = 3000;
export const LOOP_STOPPED =
  'Stopped: the program ran for more than 3 seconds without a break. It may be stuck in an endless loop.';

export type PreviewOptions = { loopLimitMs?: number };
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

const LOOP_TYPES = new Set(['WhileStatement', 'DoWhileStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement']);

/**
 * Adds a __bLoop() check at the start of every loop body, the same loop
 * protection CodePen and JSBin use: a sandboxed frame shares B-AI's tab, so
 * an endless loop would otherwise freeze B-AI too. Code that can't be parsed
 * is returned unchanged (the browser then shows its syntax error).
 */
export function guardLoops(code: string): string {
  let ast: Node;
  try {
    ast = parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowAwaitOutsideFunction: true });
  } catch {
    try {
      ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
    } catch {
      return code;
    }
  }
  const inserts: { at: number; text: string }[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(visit);
    const n = node as Node & { body?: Node & { type: string } };
    if (typeof n.type === 'string' && LOOP_TYPES.has(n.type) && n.body) {
      if (n.body.type === 'BlockStatement') inserts.push({ at: n.body.start + 1, text: '__bLoop();' });
      else inserts.push({ at: n.body.start, text: '{__bLoop();' }, { at: n.body.end, text: '}' });
    }
    for (const [key, value] of Object.entries(n)) if (key !== 'type') visit(value);
  };
  visit(ast);
  let out = code;
  for (const { at, text } of inserts.sort((a, b) => b.at - a.at)) out = out.slice(0, at) + text + out.slice(at);
  return out;
}

/**
 * Defines __bLoop. The clock starts at the first check in each task (a click,
 * a timer, the page load) and a microtask clears it when the task ends, so only
 * code running without a break is counted. Answering prompt/alert/confirm
 * restarts the clock: waiting for the user doesn't count.
 */
const loopGuardScript = (limitMs: number, banner: boolean) => `<script>
(() => {
  let started = 0, armed = false, shown = false;
  window.__bLoop = () => {
    if (!armed) { armed = true; started = Date.now(); queueMicrotask(() => { armed = false; }); return; }
    if (Date.now() - started > ${limitMs}) {
      if (${banner} && !shown) {
        // HTML apps have no console area: show the message on the page itself.
        shown = true;
        const note = document.createElement('div');
        note.id = 'b-ai-loop-stopped';
        note.textContent = ${jsString(LOOP_STOPPED)};
        note.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:8px 12px;background:#fef3c7;color:#92400e;font:13px/1.4 system-ui,sans-serif';
        document.documentElement.appendChild(note);
      }
      throw new Error(${jsString(LOOP_STOPPED)});
    }
  };
  for (const name of ['prompt', 'alert', 'confirm']) {
    const original = window[name];
    if (typeof original === 'function') window[name] = function (...args) {
      try { return original.apply(window, args); } finally { started = Date.now(); }
    };
  }
})();
</script>`;

const JS_TYPES = new Set(['', 'text/javascript', 'application/javascript', 'module']);

/**
 * Guards every inline script of an HTML app (best effort) and puts the guard
 * at the top of the page: right after <head>, else after <html> or <!DOCTYPE>,
 * else first. Never at the first "<script" text, which may sit in a comment.
 */
function guardHtml(html: string, limitMs: number): string {
  let found = false;
  // Comments and <textarea> text are kept as they are: "<script>" inside them isn't a script.
  // An opening tag's attributes may hold quoted ">" characters.
  const pattern =
    /(<!--[\s\S]*?-->)|(<textarea\b[\s\S]*?<\/textarea\s*>)|(<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>)([\s\S]*?)(<\/script\s*>)/gi;
  const guarded = html.replace(pattern, (all, comment, textarea, open: string, attrs: string, body: string, close: string) => {
    if (comment || textarea) return all;
    if (/(?<![\w-])src\s*=/i.test(attrs)) {
      found = true;
      return all;
    }
    const type = (/(?<![\w-])type\s*=\s*["']?([^"'>]*)/i.exec(attrs)?.[1] ?? '').split(';')[0].trim().toLowerCase();
    if (!JS_TYPES.has(type)) return all;
    found = true;
    return open + guardLoops(body) + close;
  });
  if (!found) return guarded;
  const anchor = /<head\b[^>]*>/i.exec(guarded) ?? /<html\b[^>]*>/i.exec(guarded) ?? /<!doctype[^>]*>/i.exec(guarded);
  const at = anchor ? anchor.index + anchor[0].length : 0;
  return guarded.slice(0, at) + loopGuardScript(limitMs, true) + guarded.slice(at);
}

function javascriptDoc(code: string, limitMs: number): string {
  return `${CONSOLE_HEAD}
${loopGuardScript(limitMs, false)}
<script>
for (const level of ['log', 'info', 'warn', 'error']) {
  console[level] = (...args) => out(args.map(show).join(' '), level === 'error' || level === 'warn' ? 'err' : '');
}
window.addEventListener('error', (e) => out('Error: ' + (e.error && e.error.message ? e.error.message : e.message), 'err'));
window.addEventListener('unhandledrejection', (e) => out('Error: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)), 'err'));
const userScript = document.createElement('script');
userScript.textContent = ${jsString(guardLoops(code))};
document.body.appendChild(userScript);
</script></body></html>`;
}

/**
 * Python loop protection: a trace function checks the clock on every line of
 * the program itself (Pyodide runs it as "<exec>"; library code isn't traced)
 * and stops it after the limit. The clock pauses while input() waits for the
 * user and while an import loads (a big library can take seconds on a slow PC).
 */
export const pythonGuard = (limitMs: number) => `
import sys, time, builtins
class ProgramStopped(BaseException):
    pass
_b_started = [time.monotonic()]
def _b_trace(frame, event, arg):
    if event == 'call' and frame.f_code.co_filename != '<exec>':
        return None
    if time.monotonic() - _b_started[0] > ${limitMs / 1000}:
        raise ProgramStopped(${JSON.stringify(LOOP_STOPPED)})
    return _b_trace
_b_input = builtins.input
def _b_guarded_input(*args):
    _b_started[0] = float('inf')  # pause the clock while waiting for the user
    try:
        return _b_input(*args)
    finally:
        _b_started[0] = time.monotonic()
builtins.input = _b_guarded_input
_b_import = builtins.__import__
_b_importing = [0]
def _b_guarded_import(*args, **kwargs):
    _b_importing[0] += 1
    _b_started[0] = float('inf')  # pause the clock while a library loads
    try:
        return _b_import(*args, **kwargs)
    finally:
        _b_importing[0] -= 1
        if _b_importing[0] == 0:
            _b_started[0] = time.monotonic()
builtins.__import__ = _b_guarded_import
sys.settrace(_b_trace)
`;

function pythonDoc(code: string, limitMs: number): string {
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
    py.runPython(${jsString(pythonGuard(limitMs))});
    py.runPython(code);
  } catch (e) {
    const message = String(e && e.message ? e.message : e);
    out(message.includes('ProgramStopped') ? ${jsString(LOOP_STOPPED)} : message, 'err');
  }
  if (pending) out(pending);
})();
</script></body></html>`;
}

/** The srcdoc for a sandboxed preview of one app file. */
export function buildPreviewDoc(language: PreviewLanguage, code: string, options: PreviewOptions = {}): string {
  const limitMs = options.loopLimitMs ?? LOOP_LIMIT_MS;
  if (language === 'javascript') return javascriptDoc(code, limitMs);
  if (language === 'python') return pythonDoc(code, limitMs);
  if (/<html|<body/i.test(code)) return guardHtml(code, limitMs);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${guardHtml(code, limitMs)}</body></html>`;
}

/**
 * HTML apps show right away. Console programs (JavaScript, Python) wait for a
 * Run click, so reopening a chat doesn't pop up every program's input() dialogs.
 */
export function startsAutomatically(language: PreviewLanguage): boolean {
  return language === 'html';
}
