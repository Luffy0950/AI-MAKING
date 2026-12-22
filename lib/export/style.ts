/** Letter ("short bond") paper with 1-inch margins. Change here to switch paper size. */
export const PAGE = { widthIn: 8.5, heightIn: 11, marginIn: 1 };

/** Shown where a signature name or position is unknown. */
export const BLANK = '________________';

export const FONT = { body: 11, title: 18, heading: 13, small: 10 };
export const COLOR = { text: '111111', muted: '555555', accent: '1F4E79', headerFill: 'DCE6F1', border: 'A6A6A6' };

/** Pads short rows with '' and cuts long ones to the column count. */
export function normalizeRows(columns: string[], rows: string[][]): string[][] {
  return rows.map((r) => Array.from({ length: columns.length }, (_, i) => r[i] ?? ''));
}

// "Report" is our first sheet; Excel itself reserves "History".
const RESERVED = ['report', 'history'];

/** Excel-safe, unique sheet names (max 31 chars, no : \ / ? * [ ]). "Report" is reserved for the first sheet. */
export function sheetNames(headings: string[]): string[] {
  const used = new Set<string>(RESERVED);
  return headings.map((h) => {
    const base =
      h
        .replace(/[\\/]/g, ' - ')
        .replace(/[:?*[\]]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^'+|'+$/g, '') // Excel rejects names starting or ending with '
        .trim()
        .slice(0, 31)
        .trim() || 'Table';
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) {
      const suffix = ` (${n})`;
      name = base.slice(0, 31 - suffix.length).trim() + suffix;
    }
    used.add(name.toLowerCase());
    return name;
  });
}
