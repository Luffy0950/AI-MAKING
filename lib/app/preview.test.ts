import { it, expect } from 'vitest';
// @ts-expect-error jsdom ships no type declarations.
import { JSDOM } from 'jsdom';
import { buildPreviewDoc, guardLoops, LOOP_STOPPED, PREVIEW_SANDBOX, PYODIDE_VERSION, pythonGuard, startsAutomatically } from './preview';

it('returns a full HTML page unchanged and wraps a fragment with UTF-8', () => {
  const page = '<!DOCTYPE html><html><body>Hi</body></html>';
  expect(buildPreviewDoc('html', page)).toBe(page);
  const doc = buildPreviewDoc('html', '<button>Kalkula</button>');
  expect(doc).toContain('<meta charset="utf-8">');
  expect(doc).toContain('<button>Kalkula</button>');
});

it('never lets user code close the script in the console pages', () => {
  for (const lang of ['javascript', 'python'] as const) {
    const doc = buildPreviewDoc(lang, 'x = "</script><script>alert(1)</script><!--"');
    expect(doc).not.toContain('</script><script>alert(1)');
    expect(doc).not.toContain('<!--"');
    expect(doc).toContain('<meta charset="utf-8">');
  }
});

it('pins one Pyodide version and has the offline and loading messages', () => {
  const doc = buildPreviewDoc('python', 'print(1)');
  expect(doc).toContain(`https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`);
  expect(doc).toContain('Python preview needs internet the first time. Check your connection and press Run again.');
  expect(doc).toContain('Loading Python… (first time takes a moment)');
});

it('sandbox never allows same-origin, top navigation or popups', () => {
  expect(PREVIEW_SANDBOX).toBe('allow-scripts allow-modals allow-forms');
  expect(PREVIEW_SANDBOX).not.toMatch(/same-origin|top-navigation|popups/);
});

const runJs = (code: string) => new JSDOM(buildPreviewDoc('javascript', code), { runScripts: 'dangerously' }).window.document;
const output = (code: string) => runJs(code).getElementById('out')!.textContent;

it('JavaScript page shows console output', () => {
  expect(output('console.log("kumusta")')).toContain('kumusta');
});

it('JavaScript page shows errors instead of a blank page', () => {
  expect(output('throw new Error("mali")')).toContain('mali');
});

it('JavaScript page runs code containing </script> as code', () => {
  expect(output('console.log("a</script>b")')).toContain('a</script>b');
});

it('starts HTML apps right away but waits for Run on console programs', () => {
  expect(startsAutomatically('html')).toBe(true);
  expect(startsAutomatically('javascript')).toBe(false);
  expect(startsAutomatically('python')).toBe(false);
});

it('adds a loop check to every kind of loop, and leaves code it cannot parse alone', () => {
  const g = guardLoops('while (a) { x(); } for (;;) y(); do { z() } while (b); for (const k of ks) {}');
  expect(g.match(/__bLoop\(\);/g)).toHaveLength(4);
  expect(guardLoops('const s = "while (true) {}";')).toBe('const s = "while (true) {}";');
  expect(guardLoops('while (')).toBe('while (');
});

const runDoc = (doc: string, beforeParse?: (w: Window) => void) =>
  new JSDOM(doc, { runScripts: 'dangerously', beforeParse }).window.document;

it('stops an endless loop in a JavaScript program with a clear message', () => {
  const text = runDoc(buildPreviewDoc('javascript', 'console.log("start"); while (true) {}', { loopLimitMs: 100 })).getElementById('out')!.textContent;
  expect(text).toContain('start');
  expect(text).toContain(LOOP_STOPPED);
});

it('stops an endless loop in an HTML app script and still runs the next script', () => {
  const page = '<html><body><p id="x"></p><script>while (true) {}</script><script>document.getElementById("x").textContent = "after"</script></body></html>';
  expect(runDoc(buildPreviewDoc('html', page, { loopLimitMs: 100 })).getElementById('x')!.textContent).toBe('after');
});

it('does not count time spent waiting for the user to answer prompt()', () => {
  const slowPrompt = (w: Window) => {
    w.prompt = () => {
      const end = Date.now() + 150;
      while (Date.now() < end);
      return '1';
    };
  };
  const doc = buildPreviewDoc('javascript', 'for (let i = 0; i < 3; i++) { prompt("n"); } console.log("done");', { loopLimitMs: 100 });
  const text = runDoc(doc, slowPrompt).getElementById('out')!.textContent;
  expect(text).toContain('done');
  expect(text).not.toContain(LOOP_STOPPED);
});

it('guards Python with a time check that ignores time spent in input()', () => {
  const doc = buildPreviewDoc('python', 'while True: pass');
  expect(doc).toContain('sys.settrace');
  expect(doc).toContain('builtins.input');
  expect(doc).toContain(LOOP_STOPPED);
});

it('puts the loop guard in the head, not inside a comment that mentions <script>', () => {
  const page =
    '<html><head><!-- <script src="x.js"></script> --></head><body><p id="x"></p><script>for (let i = 0; i < 3; i++) {} document.getElementById("x").textContent = "ok"</script></body></html>';
  expect(runDoc(buildPreviewDoc('html', page, { loopLimitMs: 100 })).getElementById('x')!.textContent).toBe('ok');
});

it('shows a message in an HTML app that the loop guard stopped', () => {
  const page = '<html><body><script>while (true) {}</script></body></html>';
  const doc = runDoc(buildPreviewDoc('html', page, { loopLimitMs: 100 }));
  expect(doc.getElementById('b-ai-loop-stopped')?.textContent).toBe(LOOP_STOPPED);
});

it('Python guard only checks the clock in the program itself, not in libraries it imports', () => {
  expect(pythonGuard(3000)).toContain("frame.f_code.co_filename != '<exec>'");
  expect(pythonGuard(3000)).toContain('builtins.__import__ = _b_guarded_import');
});

const guardCount = (page: string) => (buildPreviewDoc('html', page).match(/__bLoop\(\);/g) ?? []).length;

it('guards inline scripts with a charset in the type, a data-src attribute or a ">" inside an attribute', () => {
  expect(guardCount('<html><body><script type="text/javascript; charset=utf-8">while (a) {}</script></body></html>')).toBe(1);
  expect(guardCount('<html><body><script data-src="x">while (a) {}</script></body></html>')).toBe(1);
  expect(guardCount('<html><body><script data-x="a>b">while (a) {}</script></body></html>')).toBe(1);
  expect(guardCount('<html><body><script src="x.js"></script></body></html>')).toBe(0);
});

it('ignores <script> text inside comments and text boxes and still guards the real script', () => {
  const page = '<html><body><!-- <script>while (x) {}</script> --><textarea><script> example</textarea><script>for (;;) {}</script></body></html>';
  const doc = buildPreviewDoc('html', page);
  expect(guardCount(page)).toBe(1);
  expect(doc).toContain('<!-- <script>while (x) {}</script> -->');
  expect(doc).toContain('<textarea><script> example</textarea>');
});
