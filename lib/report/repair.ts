/**
 * Fixes common slips small models make when calling create_report, before validation:
 * block types like "p", "ul" or "Table", missing block types, and numbers where strings belong.
 * Returns the input unchanged when it isn't shaped like a report.
 */
const ALIASES: Record<string, string> = {
  paragraph: 'paragraph', p: 'paragraph', text: 'paragraph', para: 'paragraph',
  bullets: 'bullets', bullet: 'bullets', ul: 'bullets', list: 'bullets', bulleted: 'bullets', bullet_list: 'bullets',
  numbered: 'numbered', ol: 'numbered', number: 'numbered', numbered_list: 'numbered', ordered: 'numbered',
  table: 'table',
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'number' || typeof v === 'boolean' ? String(v) : v);
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str) : v);

/** "Mon,Leak,8" → ["Mon","Leak","8"], but only when the split gives exactly one cell per column. */
function splitRow(row: unknown, width: number): unknown {
  if (typeof row !== 'string') return strs(row);
  for (const sep of ['|', '\t', ',']) {
    const parts = row.split(sep).map((p) => p.trim());
    if (row.includes(sep) && parts.length === width) return parts;
  }
  return [row];
}

function repairBlock(b: unknown): unknown {
  if (!isObj(b)) return b;
  const raw = typeof b.type === 'string' ? b.type.trim().toLowerCase().replace(/[\s-]+/g, '_') : '';
  const type =
    ALIASES[raw] ?? (Array.isArray(b.rows) ? 'table' : Array.isArray(b.items) ? 'bullets' : typeof b.text === 'string' ? 'paragraph' : b.type);
  const out: Obj = { ...b, type };
  if (Array.isArray(b.items)) out.items = strs(b.items);
  if (Array.isArray(b.columns)) out.columns = strs(b.columns);
  if (Array.isArray(b.rows)) {
    const width = Array.isArray(b.columns) ? b.columns.length : 0;
    // [[["Mon","8"],["Tue","6"]]] → [["Mon","8"],["Tue","6"]]
    const rows = b.rows.length === 1 && Array.isArray(b.rows[0]) && b.rows[0].length > 0 && b.rows[0].every(Array.isArray) ? b.rows[0] : b.rows;
    out.rows = rows.map((r: unknown) => splitRow(r, width));
  }
  return out;
}

/** '[{"a":1}]' → [{a:1}]; anything else unchanged. */
function parseIfJsonArray(v: unknown): unknown {
  if (typeof v !== 'string' || !v.trim().startsWith('[')) return v;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
}

/**
 * Repairs a tool call's input before validation: top-level values sent as quoted JSON lists
 * ('[8, 6]') become real lists for every tool, plus the report-specific repairs for create_report.
 */
export function repairToolInput(toolName: string, input: unknown): unknown {
  if (!isObj(input)) return input;
  const out: Obj = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, parseIfJsonArray(v)]));
  return toolName === 'create_report' ? repairReportInput(out) : out;
}

export function repairReportInput(raw: unknown): unknown {
  if (!isObj(raw)) return raw;
  const input: Obj = { ...raw, sections: parseIfJsonArray(raw.sections) };
  if (!Array.isArray(input.sections)) return raw;
  input.sections = input.sections.map((s) => (isObj(s) ? { ...s, blocks: parseIfJsonArray(s.blocks) } : s));
  return {
    ...input,
    ...(Array.isArray(input.meta) ? { meta: input.meta.map((m) => (isObj(m) ? { ...m, value: str(m.value) } : m)) } : {}),
    sections: (input.sections as unknown[]).map((s) => (isObj(s) && Array.isArray(s.blocks) ? { ...s, blocks: s.blocks.map(repairBlock) } : s)),
  };
}
