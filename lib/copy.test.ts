import { it, expect, vi, afterEach } from 'vitest';
import { copyText } from './copy';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('uses the clipboard API when the browser offers it', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  await copyText('hi');
  expect(writeText).toHaveBeenCalledWith('hi');
});

it('falls back to execCommand on plain http, where there is no clipboard API', async () => {
  vi.stubGlobal('navigator', {});
  const exec = vi.fn().mockReturnValue(true);
  document.execCommand = exec;
  await copyText('kumusta');
  expect(exec).toHaveBeenCalledWith('copy');
  expect(document.querySelector('textarea')).toBeNull();
});
