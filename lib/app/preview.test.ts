import { it, expect } from 'vitest';
// @ts-expect-error jsdom ships no type declarations, and the plan adds no new dependencies.
import { JSDOM } from 'jsdom';
import { buildPreviewDoc, PREVIEW_SANDBOX, PYODIDE_VERSION, startsAutomatically } from './preview';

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

it('JavaScript page shows console output', () => {
  expect(runJs('console.log("kumusta")').body.textContent).toContain('kumusta');
});

it('JavaScript page shows errors instead of a blank page', () => {
  expect(runJs('throw new Error("mali")').body.textContent).toContain('mali');
});

it('JavaScript page runs code containing </script> as code', () => {
  expect(runJs('console.log("a</script>b")').body.textContent).toContain('a</script>b');
});

it('starts HTML apps right away but waits for Run on console programs', () => {
  expect(startsAutomatically('html')).toBe(true);
  expect(startsAutomatically('javascript')).toBe(false);
  expect(startsAutomatically('python')).toBe(false);
});
