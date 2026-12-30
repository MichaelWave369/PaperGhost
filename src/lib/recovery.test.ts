import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createBackupArchive, restoreShelfBackup, verifyShelfBackup, sha256 } from './backup';
import { allPublications, notesFor, storeImport, addNote, sourceBlob, saveWorksheetDraft, allWorksheetDrafts } from './db';
import type { Publication } from '../types';
import { initialWorksheetDraft, FIELD_WORKSHEETS } from './worksheets';

async function item(text: string, id: string = crypto.randomUUID()) {
  const source = new Blob([text]);
  const metadata: Publication = { id, title: text, fileName: 'book.txt', format: 'text', size: source.size,
    hash: await sha256(source), importedAt: '2026-12-29', updatedAt: '2026-12-29', page: 1, skin: 'book' };
  return { source, metadata };
}

describe('R11 recovery without source replacement', () => {
  it('verifies an archive without reading or writing the shelf, then round-trips originals', async () => {
    const original = await item('original text');
    const note = { id: crypto.randomUUID(), publicationId: original.metadata.id, text: 'reflection', createdAt: '2026-12-29' };
    const archive = await createBackupArchive([original], [note], []);
    const before = await allPublications();
    expect(await verifyShelfBackup(archive)).toEqual({ publications: 1, sourceBytes: original.source.size });
    expect(await allPublications()).toEqual(before);
    expect(await restoreShelfBackup(archive)).toMatchObject({ restored: 1, notes: 1 });
    expect(await (await sourceBlob(original.metadata.id)).text()).toBe('original text');
    expect(await notesFor(original.metadata.id)).toEqual([note]);
  });
  it('refuses a damaged archive without adding any source', async () => {
    const original = await item('unmodified');
    const zip = await JSZip.loadAsync(await createBackupArchive([original], [], []));
    zip.file('sources/' + original.metadata.id + '.bin', 'tampered');
    const damaged = await zip.generateAsync({ type: 'blob' });
    const before = await allPublications();
    await expect(verifyShelfBackup(damaged)).rejects.toThrow('integrity');
    await expect(restoreShelfBackup(damaged)).rejects.toThrow('integrity');
    expect(await allPublications()).toEqual(before);
  });
  it('keeps existing reading state, notes, and worksheets on restore', async () => {
    const original = await item('shared bytes');
    const id = crypto.randomUUID();
    const local = { id, publicationId: original.metadata.id, text: 'local edit', createdAt: '2026-12-30' };
    await storeImport({ ...original.metadata, page: 9 }, original.source);
    await addNote(local);
    const draft = initialWorksheetDraft(FIELD_WORKSHEETS[0]);
    await saveWorksheetDraft({ ...draft, content: 'local worksheet' });
    const archive = await createBackupArchive([original], [{ ...local, text: 'old note' }], [], [], [draft]);
    expect(await restoreShelfBackup(archive)).toMatchObject({ restored: 0, skipped: 1, notes: 0, worksheets: 0 });
    expect(await notesFor(original.metadata.id)).toEqual([local]);
    expect((await allPublications()).find(p => p.id === original.metadata.id)?.page).toBe(9);
    expect((await allWorksheetDrafts()).find(p => p.id === draft.id)?.content).toBe('local worksheet');
  });
  it('rolls back the whole merge on conflicting publication identity', async () => {
    const first = await item('local original');
    await storeImport(first.metadata, first.source);
    const conflict = await item('different source', first.metadata.id);
    const other = await item('new book');
    const before = await allPublications();
    const archive = await createBackupArchive([other, conflict], [], []);
    await expect(restoreShelfBackup(archive)).rejects.toThrow('different local publication');
    expect(await allPublications()).toEqual(before);
    expect(await (await sourceBlob(first.metadata.id)).text()).toBe('local original');
  });
});
