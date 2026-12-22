type Cited = { n: number; url: string };

export const REMOVED_LINK = '(link removed: not from the search)';

const MD_LINK = /\[([^\]\n]*)\]\((https?:\/\/[^\s)]+)\)/g;
// [n] used as a citation: not straight after a letter or digit, so arr[1] stays as written.
const CITATION = /(?<![\w])\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\](?!\()/g;
const BARE_URL = /<?https?:\/\/[^\s<>()\]]*[^\s<>()\].,;:!?'"]>?/g;

/**
 * Checks an answer's sources before it is shown. [n] becomes a link to search result n; numbers and links that
 * did not come from this answer's search are removed, because an AI can invent sources that look real.
 * Code blocks are left as they are.
 */
export function checkCitations(body: string, sources: Cited[]): { body: string; cited: Set<number>; removed: number } {
  const byN = new Map(sources.map((s) => [s.n, s.url]));
  const real = new Set(sources.map((s) => s.url));
  const cited = new Set<number>();
  let removed = 0;

  const parts = body.split(/(```[\s\S]*?(?:```|$))/);
  const out = parts.map((part, i) => {
    if (i % 2 === 1) return part; // a fenced code block
    const kept: string[] = [];
    const hold = (s: string) => `\u0000${kept.push(s) - 1}\u0000`;
    let text = part.replace(MD_LINK, (whole, label: string, url: string) => {
      if (real.has(url)) return hold(whole);
      removed++;
      return label;
    });
    text = text.replace(CITATION, (_, list: string) =>
      list
        .split(',')
        .map((num) => {
          const n = Number(num.trim());
          const url = byN.get(n);
          if (!url) {
            removed++;
            return '';
          }
          cited.add(n);
          return hold(`[[${n}]](${url})`);
        })
        .join(''),
    );
    text = text.replace(BARE_URL, (url) => {
      if (real.has(url.replace(/^<|>$/g, ''))) return url;
      removed++;
      return REMOVED_LINK;
    });
    return text.replace(/\u0000(\d+)\u0000/g, (_, k: string) => kept[Number(k)]);
  });
  return { body: out.join(''), cited, removed };
}
