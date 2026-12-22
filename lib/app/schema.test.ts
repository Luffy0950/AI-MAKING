import { it, expect } from 'vitest';
import { AppSchema, downloadName, validateApp } from './schema';

const base = { title: 'Calc', language: 'python', filename: 'calc.py', code: 'print(1)', summary: 's' } as const;

it('accepts a matching language and extension', () => {
  expect(validateApp(base)).toEqual([]);
  expect(validateApp({ ...base, language: 'html', filename: 'a.HTM' })).toEqual([]);
  expect(validateApp({ ...base, language: 'cpp', filename: 'a.cc', howToRun: 'g++ a.cc' })).toEqual([]);
});

it('rejects an extension that does not match the language', () => {
  expect(validateApp({ ...base, filename: 'calc.js' }).join(' ')).toMatch(/\.py/);
});

it('lets "other" use any extension', () => {
  expect(validateApp({ ...base, language: 'other', filename: 'x.rb', howToRun: 'ruby x.rb' })).toEqual([]);
});

it('rejects empty code and code over 60 KB counted in UTF-8 bytes', () => {
  expect(validateApp({ ...base, code: '  ' })).not.toEqual([]);
  expect(validateApp({ ...base, code: 'a'.repeat(61440) })).toEqual([]);
  expect(validateApp({ ...base, code: 'ñ'.repeat(30721) })).not.toEqual([]); // 61,442 bytes, 30,721 chars
});

it('requires howToRun for languages without preview', () => {
  expect(validateApp({ ...base, language: 'java', filename: 'Calc.java' })).not.toEqual([]);
  expect(validateApp({ ...base, language: 'java', filename: 'Calc.java', howToRun: 'javac Calc.java' })).toEqual([]);
});

it('makes a safe download name with the right extension', () => {
  expect(downloadName('calc.py', 'python')).toBe('calc.py');
  expect(downloadName('../../x.py', 'python')).toBe('x.py');
  expect(downloadName('con:.py', 'python')).toBe('con.py');
  expect(downloadName('calc.js', 'python')).toBe('calc.js.py');
  expect(downloadName('', 'java')).toBe('app.java');
  expect(downloadName('...', 'other')).toBe('app.txt');
});

it('accepts null for the optional fields, as some AIs send', () => {
  expect(AppSchema.safeParse({ ...base, howToRun: null, revises: null }).success).toBe(true);
  expect(validateApp({ ...base, howToRun: null })).toEqual([]);
  expect(validateApp({ ...base, language: 'java', filename: 'C.java', howToRun: null })).not.toEqual([]);
});
