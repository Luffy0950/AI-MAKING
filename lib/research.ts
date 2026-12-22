import type { SearchResult } from './tavily';

export type SourceKind = 'official' | 'community' | 'other';
export type NumberedResult = SearchResult & { n: number; site: string; kind: SourceKind; checked: string };

// Official documentation and public bodies. Checked by hostname ending.
const OFFICIAL_HOSTS = [
  'laravel.com', 'php.net', 'developer.mozilla.org', 'nodejs.org', 'python.org', 'react.dev', 'nextjs.org',
  'vuejs.org', 'angular.dev', 'typescriptlang.org', 'learn.microsoft.com', 'developers.google.com', 'ai.google.dev',
  'w3.org', 'whatwg.org', 'ietf.org', 'rfc-editor.org', 'mysql.com', 'postgresql.org', 'sqlite.org', 'oracle.com',
  'java.com', 'kotlinlang.org', 'go.dev', 'rust-lang.org', 'tailwindcss.com', 'getbootstrap.com', 'git-scm.com',
  'docker.com', 'apple.com', 'android.com', 'who.int', 'un.org', 'worldbank.org',
];
const COMMUNITY_HOSTS = [
  'stackoverflow.com', 'stackexchange.com', 'reddit.com', 'quora.com', 'medium.com', 'dev.to', 'hashnode.dev',
  'facebook.com', 'x.com', 'twitter.com', 'youtube.com', 'tiktok.com', 'wordpress.com', 'blogspot.com', 'substack.com',
];

function host(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

const endsWithHost = (h: string, list: string[]) => list.some((d) => h === d || h.endsWith(`.${d}`));

/** Official docs and government pages come first; forums and blogs are someone's opinion. */
export function sourceKind(url: string): SourceKind {
  const h = host(url);
  if (!h) return 'other';
  if (endsWithHost(h, COMMUNITY_HOSTS) || /(^|\.)(blog|forum|forums|community)\./.test(h)) return 'community';
  if (endsWithHost(h, OFFICIAL_HOSTS) || /\.(gov|edu|mil)(\.[a-z]{2})?$/.test(h) || /^(docs|developer|developers|learn)\./.test(h)) {
    return 'official';
  }
  return 'other';
}

export function siteName(url: string): string {
  return host(url) ?? url;
}

const RANK: Record<SourceKind, number> = { official: 0, other: 1, community: 2 };

/**
 * Numbers search results for one answer. Numbers carry across searches, and a page found twice keeps its
 * first number, so the AI's [n] citations always point at one real page.
 */
export function sourceRegistry(checked: string) {
  const numbers = new Map<string, number>();
  return {
    add(results: SearchResult[]): NumberedResult[] {
      return results
        .map((r) => ({ ...r, site: siteName(r.url), kind: sourceKind(r.url), checked }))
        .sort((a, b) => RANK[a.kind] - RANK[b.kind])
        .map((r) => {
          if (!numbers.has(r.url)) numbers.set(r.url, numbers.size + 1);
          return { ...r, n: numbers.get(r.url)! };
        });
    },
  };
}
