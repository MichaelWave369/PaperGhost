import { describe, expect, it } from 'vitest';
import { exactTextAnchor, matchesTextAnchor, validateAnchor } from './anchors';
import { createBackupArchive, verifyShelfBackup, sha256 } from './backup';
import type { Publication } from '../types';
import JSZip from 'jszip';

const hash = 'a'.repeat(64);
describe('R12 source anchors', () => {
  it('binds a unique exact selected passage to source offsets, including Unicode', () => {
    const source = '🌱 A source passage. Another thought.';
    const anchor = exactTextAnchor(source, 'source passage', hash);
    expect(anchor).toEqual({ kind: 'text', sourceSha256: hash, start: 5, end: 19, quote: 'source passage' });
    expect(validateAnchor(anchor, { format: 'markdown', hash })).toBe(true);
    expect(matchesTextAnchor(source, anchor!)).toBe(true);
    expect(matchesTextAnchor('another' + source, anchor!)).toBe(false);
  });
  it('refuses repeated, missing, transformed, blank and excessive selections', () => {
    for (const [source, passage] of [['one one','one'], ['**strong** side','strong side'], ['abc','xyz'], ['abc',''], ['a'.repeat(501),'a'.repeat(501)]]) {
      expect(exactTextAnchor(source, passage, hash)).toBeUndefined();
    }
  });
  it('refuses wrong source, invalid pages, invalid CFIs and unexpected fields', () => {
    const page = { kind: 'page', sourceSha256: hash, page: 2 };
    expect(validateAnchor(page, { format: 'pdf', hash })).toBe(true);
    expect(validateAnchor(page, { format: 'image', hash })).toBe(false);
    expect(validateAnchor(page, { format: 'pdf', hash: 'b'.repeat(64) })).toBe(false);
    expect(validateAnchor({ ...page, page: 0 }, { format: 'pdf', hash })).toBe(false);
    expect(validateAnchor({ ...page, execute: true }, { format: 'pdf', hash })).toBe(false);
    expect(validateAnchor({ kind: 'epub', sourceSha256: hash, cfi: 'epubcfi(/6/2!/4/2/1:0)' }, { format: 'epub', hash })).toBe(true);
    expect(validateAnchor({ kind: 'epub', sourceSha256: hash, cfi: 'http://example.test' }, { format: 'epub', hash })).toBe(false);
  });
  it('round-trips anchored and legacy notes, rejects altered source offsets in backup', async () => {
    const source = new Blob(['One precise passage.']);
    const metadata: Publication = { id: crypto.randomUUID(), title: 'Test', format: 'text', fileName: 'test.txt',
      size: source.size, hash: await sha256(source), importedAt: '2026-12-29', updatedAt: '2026-12-29', page: 1, skin: 'book' };
    const anchor = exactTextAnchor(await source.text(), 'precise', metadata.hash)!;
    const note = { id: crypto.randomUUID(), publicationId: metadata.id, text: 'Observation', createdAt: '2026-12-29', anchor };
    const oldNote = { id: crypto.randomUUID(), publicationId: metadata.id, text: 'Legacy', createdAt: '2026-12-29' };
    const archive = await createBackupArchive([{ metadata, source }], [note, oldNote], []);
    expect(await verifyShelfBackup(archive)).toEqual({ publications: 1, sourceBytes: source.size });
    const zip = await JSZip.loadAsync(archive);
    const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
    expect(manifest.notes).toEqual([note, oldNote]);
    manifest.notes[0].anchor.start += 1;
    manifest.notes[0].anchor.end += 1;
    zip.file('manifest.json', JSON.stringify(manifest));
    await expect(verifyShelfBackup(await zip.generateAsync({ type: 'blob' }))).rejects.toThrow('does not match');
  });
});
