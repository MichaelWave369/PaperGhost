import type { Publication } from '../types';
import { validateBloomPacket } from './bloom';
import type { BloomPacket } from './bloom';
import { matchesTextAnchor } from './anchors';
import { sha256 } from './backup';

export const MAX_BLOOM_LAYERS = 48;
export interface BloomLayer {
  id: string;
  publicationId: string;
  acceptedAt: string;
  packet: BloomPacket;
}
export function validBloomLayer(value: unknown): value is BloomLayer {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const keys = ['id','publicationId','acceptedAt','packet'];
  return Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k)) &&
    validateBloomPacket(v.packet) && v.id === v.packet.id &&
    typeof v.publicationId === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.publicationId) &&
    typeof v.acceptedAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.acceptedAt) &&
    Number.isFinite(Date.parse(v.acceptedAt)) && new Date(v.acceptedAt).toISOString() === v.acceptedAt;
}
export function layerMatchesPublication(layer: BloomLayer, publication: Publication): boolean {
  return layer.publicationId === publication.id && layer.packet.source.sha256 === publication.hash.toLowerCase() && layer.packet.source.format === publication.format;
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}
function identities(layer: BloomLayer): string[] {
  return [layer.id,...layer.packet.contributions.map(c => c.id)];
}
/** Exact repeated acceptance is idempotent; any conflicting packet or contribution identity refuses the entire merge. */
export function newBloomLayers(existing: readonly BloomLayer[], incoming: readonly BloomLayer[]): BloomLayer[] {
  const map = new Map<string, BloomLayer>();
  const occupied = new Set<string>();
  const result: BloomLayer[] = [];
  const insert = (layer: BloomLayer) => {
    if (!validBloomLayer(layer)) throw new Error('Invalid Bloom layer.');
    if (identities(layer).some(id => occupied.has(id))) throw new Error('Conflicting Bloom packet or contribution identity. No changes made.');
    for (const id of identities(layer)) occupied.add(id);
    map.set(layer.id,layer);
  };
  for (const layer of existing) insert(layer);
  const seen = new Set<string>();
  for (const layer of incoming) {
    if (!validBloomLayer(layer) || seen.has(layer.id)) throw new Error('Invalid or duplicate incoming Bloom layer.');
    seen.add(layer.id);
    const old = map.get(layer.id);
    if (old) {
      if (old.publicationId !== layer.publicationId || canonical(old.packet) !== canonical(layer.packet)) throw new Error('Conflicting Bloom packet identity. No changes made.');
      continue; // preserve original local acceptance timestamp
    }
    insert(layer);
    result.push(layer);
  }
  if (map.size > MAX_BLOOM_LAYERS) throw new Error('Bloom layer limit reached. Save a private backup before removing a layer.');
  return result;
}
export function bloomTextLocationsMatch(packet: BloomPacket, text: string): boolean {
  return packet.contributions.every(({anchor}) => anchor.kind === 'text-location' ? anchor.end <= text.length :
    anchor.kind === 'text' && matchesTextAnchor(text, anchor));
}
/** Source bytes and decoded offsets are checked; page/CFI resolution and attribution remain unverified. */
export async function requireBloomSource(layer: BloomLayer, publication: Publication, source: Blob): Promise<void> {
  if (!validBloomLayer(layer) || !layerMatchesPublication(layer,publication) || source.size !== publication.size ||
      await sha256(source) !== layer.packet.source.sha256) throw new Error('Bloom packet source does not match this publication.');
  if (['markdown','text'].includes(publication.format) && !bloomTextLocationsMatch(layer.packet,await source.text())) throw new Error('Bloom packet has mismatched text locations.');
}
