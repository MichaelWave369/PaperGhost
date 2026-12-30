import type { Publication, ReadingAnchor } from '../types';

const HASH = /^[a-f0-9]{64}$/;
const CFI = /^epubcfi\([^\u0000-\u001f\u007f]{1,2048}\)$/;

export function validateAnchor(value: unknown, publication: Pick<Publication, 'format' | 'hash'>): value is ReadingAnchor {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const a = value as Record<string, unknown>;
  if (typeof a.sourceSha256 !== 'string' || !HASH.test(a.sourceSha256) || a.sourceSha256 !== publication.hash.toLowerCase()) return false;
  const exactKeys = (keys: string[]) => Object.keys(a).length === keys.length && keys.every(key => Object.hasOwn(a, key));
  if (a.kind === 'page') return exactKeys(['kind', 'sourceSha256', 'page']) &&
    ['pdf', 'cbz', 'image'].includes(publication.format) && typeof a.page === 'number' && Number.isSafeInteger(a.page) && a.page >= 1 &&
    (publication.format !== 'image' || a.page === 1);
  if (a.kind === 'epub') return exactKeys(['kind', 'sourceSha256', 'cfi']) &&
    publication.format === 'epub' && typeof a.cfi === 'string' && CFI.test(a.cfi);
  if (a.kind === 'text') return exactKeys(['kind', 'sourceSha256', 'start', 'end', 'quote']) &&
    ['text', 'markdown'].includes(publication.format) &&
    typeof a.start === 'number' && Number.isSafeInteger(a.start) && a.start >= 0 &&
    typeof a.end === 'number' && Number.isSafeInteger(a.end) && a.end > a.start &&
    typeof a.quote === 'string' && a.quote.trim().length > 0 && a.quote.length <= 500 &&
    a.end - a.start === a.quote.length;
  return false;
}

/** Match exactly one occurrence in the decoded, unmodified source, never guess transformed Markdown offsets. */
export function exactTextAnchor(source: string, selected: string, hash: string): ReadingAnchor | undefined {
  if (!selected.trim() || selected.length > 500 || !HASH.test(hash)) return undefined;
  const start = source.indexOf(selected);
  if (start < 0 || source.indexOf(selected, start + 1) >= 0) return undefined;
  return { kind: 'text', sourceSha256: hash, start, end: start + selected.length, quote: selected };
}

export function anchorLabel(anchor: ReadingAnchor): string {
  switch (anchor.kind) {
    case 'page': return 'Source page ' + anchor.page;
    case 'epub': return 'EPUB location (CFI)';
    case 'text': return 'Source text offsets ' + anchor.start + '–' + anchor.end + ' (UTF-16)';
  }
}

export function matchesTextAnchor(source: string, anchor: ReadingAnchor): boolean {
  return anchor.kind !== 'text' || source.slice(anchor.start, anchor.end) === anchor.quote;
}
