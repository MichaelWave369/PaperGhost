import type { PersonalNote, Publication, PublicationFormat, ReadingAnchor } from '../types';
import { validateAnchor, matchesTextAnchor } from './anchors';
import { sha256 } from './backup';

export const BLOOM_SCHEMA = 'paperghost.bloom.v1';
export const BLOOM_MAX_BYTES = 128 * 1024;
export const BLOOM_MAX_NOTES = 12;
const HASH = /^[a-f0-9]{64}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const FORMATS = ['pdf', 'epub', 'cbz', 'markdown', 'text', 'image'];
export type BloomAnchor = ReadingAnchor | {kind: 'text-location'; sourceSha256: string; start: number; end: number};
export interface BloomContribution { id: string; anchor: BloomAnchor; text: string; }
export interface BloomPacket {
  schema: typeof BLOOM_SCHEMA; id: string; createdAt: string;
  source: { sha256: string; format: PublicationFormat };
  contributor: string; rights: 'recipient-review-only';
  contributions: BloomContribution[];
}
function record(v: unknown, keys: string[]): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
}
function bounded(v: unknown, max: number): v is string { return typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v); }
function id(v: unknown): v is string { return typeof v === 'string' && UUID.test(v); }
function timestamp(v: unknown): v is string { return typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v; }
function validBloomAnchor(a: unknown, p: Pick<Publication, 'format' | 'hash'>): a is BloomAnchor {
  if (record(a, ['kind','sourceSha256','start','end']) && a.kind === 'text-location') {
    return ['markdown','text'].includes(p.format) && a.sourceSha256 === p.hash && typeof a.start === 'number' && Number.isSafeInteger(a.start) && a.start >= 0 && typeof a.end === 'number' && Number.isSafeInteger(a.end) && a.end > a.start && a.end - a.start <= 500;
  }
  return validateAnchor(a, p);
}
export function validateBloomPacket(v: unknown): v is BloomPacket {
  if (!record(v, ['schema','id','createdAt','source','contributor','rights','contributions']) || v.schema !== BLOOM_SCHEMA || !id(v.id) || !timestamp(v.createdAt) || !bounded(v.contributor, 100) || v.rights !== 'recipient-review-only') return false;
  if (!record(v.source, ['sha256','format']) || typeof v.source.sha256 !== 'string' || !HASH.test(v.source.sha256) || typeof v.source.format !== 'string' || !FORMATS.includes(v.source.format)) return false;
  if (!Array.isArray(v.contributions) || !v.contributions.length || v.contributions.length > BLOOM_MAX_NOTES) return false;
  const seen = new Set<string>([v.id]);
  for (const c of v.contributions) {
    if (!record(c, ['id','anchor','text']) || !id(c.id) || seen.has(c.id) || !bounded(c.text, 2000) || !validBloomAnchor(c.anchor, {format: v.source.format as PublicationFormat, hash: v.source.sha256})) return false;
    seen.add(c.id);
  }
  return new TextEncoder().encode(JSON.stringify(v)).length <= BLOOM_MAX_BYTES;
}
export function parseBloomPacket(text: string): BloomPacket {
  if (text.length > BLOOM_MAX_BYTES || new TextEncoder().encode(text).length > BLOOM_MAX_BYTES) throw new Error('Bloom Packet exceeds the size limit.');
  const value: unknown = JSON.parse(text);
  if (!validateBloomPacket(value)) throw new Error('Invalid or unsupported Bloom Packet.');
  return value;
}
export async function createBloomPacket(publication: Publication, source: Blob, notes: readonly PersonalNote[], selectedIds: readonly string[], contributor: string, includeQuotes: boolean): Promise<BloomPacket> {
  if (!selectedIds.length || selectedIds.length > BLOOM_MAX_NOTES || new Set(selectedIds).size !== selectedIds.length || !bounded(contributor, 100)) throw new Error('Select 1–12 anchored notes and enter a contributor label.');
  const hash = await sha256(source);
  if (hash !== publication.hash.toLowerCase()) throw new Error('Source integrity mismatch.');
  const contributions: BloomContribution[] = [];
  let decoded: string | undefined;
  for (const selected of selectedIds) {
    const matches = notes.filter(n => n.id === selected);
    if (matches.length !== 1) throw new Error('Selected note missing or ambiguous.');
    const n = matches[0];
    if (n.publicationId !== publication.id || !validateAnchor(n.anchor, publication) || !bounded(n.text, 2000)) throw new Error('A selected note is unanchored, belongs to another source, or exceeds the text limit.');
    let anchor: BloomAnchor = n.anchor;
    if (n.anchor.kind === 'text') {
      decoded ??= await source.text();
      if (!matchesTextAnchor(decoded, n.anchor)) throw new Error('A selected passage no longer matches the source.');
      if (!includeQuotes) anchor = {kind:'text-location',sourceSha256:hash,start:n.anchor.start,end:n.anchor.end};
    }
    contributions.push({id:crypto.randomUUID(),anchor,text:n.text});
  }
  const packet: BloomPacket = {schema:BLOOM_SCHEMA,id:crypto.randomUUID(),createdAt:new Date().toISOString(),source:{sha256:hash,format:publication.format},contributor:contributor.trim(),rights:'recipient-review-only',contributions};
  if (!validateBloomPacket(packet)) throw new Error('Packet does not satisfy the exchange contract.');
  return packet;
}
export async function inspectBloomSource(packet: BloomPacket, publication: Publication, source: Blob): Promise<string> {
  if (packet.source.sha256 !== publication.hash.toLowerCase() || packet.source.format !== publication.format) return 'Different source or format. Location and claims remain unverified.';
  if (await sha256(source) !== packet.source.sha256) return 'Local source integrity mismatch. Location and claims remain unverified.';
  if (publication.format === 'markdown' || publication.format === 'text') {
    const decoded = await source.text();
    if (!packet.contributions.every(({anchor}) => anchor.kind === 'text-location' ? anchor.end <= decoded.length : anchor.kind === 'text' && matchesTextAnchor(decoded, anchor))) return 'Source hash matches, but one or more text locations do not. Do not accept the locations.';
    return 'Source hash matches; text ranges are within bounds and included quotes match. Omitted excerpts are not verified; claims and authorship remain unverified.';
  }
  return 'Source hash matches. Page/CFI resolution, claims and authorship remain unverified.';
}
// Put all user text inside an indented code block: it cannot create Markdown links, headings or HTML.
function literal(text: string): string { return text.split(/\r\n|\r|\n/).map(line => '    ' + line).join('\n'); }
export function bloomMarkdown(packet: BloomPacket): string {
  if (!validateBloomPacket(packet)) throw new Error('Invalid Bloom Packet.');
  return '# Bloom Packet\n\nRecipient review only; contributor and claims are unverified. JSON is the exchange format.\n\n' +
    `Packet: ${packet.id}\n\nSource SHA-256: ${packet.source.sha256}\n\nFormat: ${packet.source.format}\n\nCreated: ${packet.createdAt}\n\nContributor (self-described):\n\n${literal(packet.contributor)}\n\n` +
    packet.contributions.map((c, i) => `## Contribution ${i + 1}\n\nID: ${c.id}\n\nLocation:\n\n${literal(JSON.stringify(c.anchor))}\n\nNote:\n\n${literal(c.text)}\n`).join('\n');
}
