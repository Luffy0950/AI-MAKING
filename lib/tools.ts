import { google } from '@ai-sdk/google';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import { ReportOutlineSchema, validateOutline } from './report/outline';
import { analyzeTable, calculate, type ParsedFile } from './report/math';
import { tavilySearch } from './tavily';
import { sourceRegistry } from './research';
import { AppSchema, validateApp } from './app/schema';

const CALC_OPS = ['sum', 'average', 'min', 'max', 'count'] as const;

export type BuildToolsOptions = {
  files: ParsedFile[];
  tavilyKey?: string;
  googleSearch: boolean;
  /** For tests. */
  fetchImpl?: typeof fetch;
  /** The date sources are checked on, YYYY-MM-DD. Defaults to today in the Philippines. */
  today?: string;
};

const manilaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

/** The tools B-AI can call. `files` are the spreadsheets attached to the latest message. */
export function buildTools({ files, tavilyKey, googleSearch, fetchImpl, today }: BuildToolsOptions): ToolSet {
  const registry = sourceRegistry(today ?? manilaToday());
  const tools: ToolSet = {
    create_report: tool({
      description:
        'Create a report or document the user can preview and download as Word, PDF or Excel. Use it for ANY report, letter, memo, minutes, summary or document request. Put all content in the outline; do not repeat it in chat.',
      inputSchema: ReportOutlineSchema,
      execute: async (outline) => {
        const problems = validateOutline(outline);
        return problems.length ? { ok: false as const, problems } : { ok: true as const };
      },
    }),
    create_app: tool({
      description:
        'Build a small working app or program the user can preview, copy and download. Use it for ANY request to build, make or create an app, program, calculator, game, tool or system. Put the complete single file in code; do not repeat the code in chat.',
      inputSchema: AppSchema,
      execute: async (app) => {
        const problems = validateApp(app);
        return problems.length ? { ok: false as const, problems } : { ok: true as const };
      },
    }),
    analyze_table: tool({
      description:
        'Compute exact numbers from an attached spreadsheet or CSV: sum, average, min, max, count or count_distinct of a column, optionally grouped by another column or filtered to rows where a column equals a value. Use it for every total, average or count taken from an attached file.',
      inputSchema: z.object({
        file: z.string().describe('The attached file name, e.g. "inventory.xlsx".'),
        sheet: z.string().optional().describe('Sheet name; defaults to the first sheet.'),
        operation: z.enum([...CALC_OPS, 'count_distinct']),
        column: z.string().optional().describe('The column to compute over. Needed for all operations except count.'),
        groupBy: z.string().optional().describe('Column to group results by.'),
        filter: z.object({ column: z.string(), equals: z.string() }).optional(),
      }),
      execute: async (args) => analyzeTable(files, args),
    }),
    calculate: tool({
      description: 'Exact arithmetic over numbers the user typed (not from a file): sum, average, min, max or count.',
      inputSchema: z.object({ operation: z.enum(CALC_OPS), values: z.array(z.number()) }),
      execute: async ({ operation, values }) => calculate(operation, values),
    }),
  };

  if (tavilyKey) {
    tools.web_search = tool({
      description:
        'Search the web for current or checkable facts. Use it for research, recent events, versions, prices, statistics, or anything you are not sure about. ' +
        'Each result has a number n (cite it as [n]), its website, and kind: official (documentation or a public body), community (forum, blog or social post: someone\'s opinion) or other.',
      inputSchema: z.object({ query: z.string().describe('A short, specific web search query.') }),
      execute: async ({ query }) => {
        const out = await tavilySearch(query, tavilyKey, fetchImpl);
        return { ...out, results: registry.add(out.results) };
      },
    });
  } else if (googleSearch) {
    tools.google_search = google.tools.googleSearch({});
  }
  return tools;
}
