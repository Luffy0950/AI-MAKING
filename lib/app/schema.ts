import { z } from 'zod';

export const APP_LANGUAGES = ['html', 'javascript', 'python', 'java', 'c', 'cpp', 'csharp', 'php', 'other'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

export type PreviewLanguage = 'html' | 'javascript' | 'python';
export const PREVIEW_LANGUAGES: readonly AppLanguage[] = ['html', 'javascript', 'python'];
export function isPreviewLanguage(l: AppLanguage): l is PreviewLanguage {
  return PREVIEW_LANGUAGES.includes(l);
}

/** 60 KB of UTF-8. */
export const MAX_CODE_BYTES = 61440;

/** Accepted file extensions per language; null means any. The first is the default. */
const EXTENSIONS: Record<AppLanguage, string[] | null> = {
  html: ['.html', '.htm'],
  javascript: ['.js'],
  python: ['.py'],
  java: ['.java'],
  c: ['.c'],
  cpp: ['.cpp', '.cc', '.cxx'],
  csharp: ['.cs'],
  php: ['.php'],
  other: null,
};
const defaultExtension = (l: AppLanguage) => EXTENSIONS[l]?.[0] ?? '.txt';

function extensionFits(filename: string, language: AppLanguage): boolean {
  const accepted = EXTENSIONS[language];
  if (!accepted) return /.\.[^.]+$/.test(filename); // any extension, but there must be one
  const lower = filename.toLowerCase();
  return accepted.some((ext) => lower.endsWith(ext) && lower.length > ext.length);
}

export const AppSchema = z.object({
  title: z.string().describe('Short app name in the user\'s language, e.g. "Simpleng Calculator".'),
  language: z.enum(APP_LANGUAGES).describe('Programming language of the file. Use html unless the user asks for another.'),
  filename: z.string().describe('File name with the right extension, e.g. calculator.html, calc.py, Calculator.java.'),
  code: z
    .string()
    .describe('The complete single file. HTML apps are self-contained: CSS in <style>, JavaScript in <script>.'),
  summary: z.string().describe("One or two sentences on what the app does, in the user's language."),
  howToRun: z
    .string()
    .nullish()
    .describe("Numbered steps to run it on a PC, in the user's language. Required for languages other than html, javascript and python."),
  revises: z.string().nullish().describe('Title of the earlier app this replaces, when the user asked for a change.'),
});
export type AppInput = z.infer<typeof AppSchema>;

/** Problems with an app, as sentences the model can act on. Empty when fine. */
export function validateApp(app: AppInput): string[] {
  const problems: string[] = [];
  if (!app.code.trim()) problems.push('code is empty: put the complete file in code.');
  const bytes = new TextEncoder().encode(app.code).length;
  if (bytes > MAX_CODE_BYTES) {
    problems.push(`code is ${Math.ceil(bytes / 1024)} KB; the limit is 60 KB. Make the app smaller and simpler.`);
  }
  if (!extensionFits(app.filename, app.language)) {
    problems.push(`filename "${app.filename}" must end in ${EXTENSIONS[app.language]!.join(' or ')} for ${app.language}.`);
  }
  if (!isPreviewLanguage(app.language) && !app.howToRun?.trim()) {
    problems.push(`howToRun is required for ${app.language}: give numbered steps to run it on a PC.`);
  }
  return problems;
}

/** A safe file name for downloading, with an extension that fits the language. */
export function downloadName(filename: string, language: AppLanguage): string {
  const last = filename.split(/[/\\]/).pop() ?? '';
  let name = last.replace(/[<>:"|?*\u0000-\u001f]/g, '').replace(/^[\s.]+|[\s.]+$/g, '');
  if (!name) name = 'app';
  return extensionFits(name, language) ? name : name + defaultExtension(language);
}
