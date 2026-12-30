import type { InkReceipt, PersonalNote, Publication } from '../types';
import type { LearningProgress } from './trails';
import type { WorksheetDraft } from './worksheets';
import type { BloomLayer } from './bloomLayers';
import { layerMatchesPublication, mergeBloomLayers, newBloomLayers, requireBloomSource } from './bloomLayers';
import type { BloomPacket } from './bloom';
import type { WitnessReview } from './witness';
import { validWitnessReview } from './witness';
import { validBranch } from './discovery';
import type { HypothesisBranch } from './discovery';

const DB_NAME = 'paperghost-local';
const DB_VERSION = 6;
type StoreName = 'publications' | 'sources' | 'notes' | 'receipts' | 'learningProgress' | 'worksheetDrafts' | 'bloomLayers';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let blocked = false;
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('publications')) db.createObjectStore('publications', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('sources')) db.createObjectStore('sources', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('notes')) {
        const notes = db.createObjectStore('notes', { keyPath: 'id' });
        notes.createIndex('publicationId', 'publicationId');
      }
      if (!db.objectStoreNames.contains('receipts')) {
        const receipts = db.createObjectStore('receipts', { keyPath: 'id' });
        receipts.createIndex('publicationId', 'publicationId');
      }
      if (!db.objectStoreNames.contains('learningProgress')) {
        db.createObjectStore('learningProgress', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('bloomLayers')) {
        const layers = db.createObjectStore('bloomLayers', { keyPath: 'id' });
        layers.createIndex('publicationId', 'publicationId');
      }
      if (!db.objectStoreNames.contains('worksheetDrafts')) {
        db.createObjectStore('worksheetDrafts', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      if (blocked) { request.result.close(); return; }
      request.result.onversionchange = () => request.result.close(); resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => { blocked = true; reject(new Error('The PaperGhost database is blocked by another tab. Close other PaperGhost tabs and reopen.')); };
  });
}

async function put(store: StoreName, value: object): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDatabase();
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const request = db.transaction(store, 'readonly').objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export async function allPublications(): Promise<Publication[]> {
  return (await getAll<Publication>('publications')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function storeImport(publication: Publication, data: Blob): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['publications', 'sources'], 'readwrite');
      tx.objectStore('publications').add(publication);
      tx.objectStore('sources').add({ id: publication.id, blob: data });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Import refused; a source identity may already exist.'));
      tx.onabort = () => reject(tx.error ?? new Error('Import aborted; no source was replaced.'));
    });
  } finally { db.close(); }
}

export async function savePublication(publication: Publication): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction('publications','readwrite');
      const store = tx.objectStore('publications');
      let failure: Error | undefined;
      const lookup = store.get(publication.id);
      lookup.onsuccess = () => {
        const old = lookup.result as Publication | undefined;
        if (!old || old.hash !== publication.hash || old.format !== publication.format || old.size !== publication.size) {
          failure = new Error('Publication identity changed or was removed. Reading position not written.');tx.abort();return;
        }
        store.put(publication);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(failure ?? tx.error ?? new Error('Reading position not written.'));
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Reading position not written.'));
    });
  } finally {db.close();}
}

export async function sourceBlob(id: string): Promise<Blob> {
  const db = await openDatabase();
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const request = db.transaction('sources', 'readonly').objectStore('sources').get(id);
      request.onsuccess = () => {
        if (request.result?.blob) resolve(request.result.blob as Blob);
        else reject(new Error('This publication has no local source. Please re-import it.'));
      };
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export async function allLearningProgress(): Promise<LearningProgress[]> {
  return getAll<LearningProgress>('learningProgress');
}
export async function saveLearningProgress(progress: LearningProgress): Promise<void> {
  await put('learningProgress', progress);
}

export async function allWorksheetDrafts(): Promise<WorksheetDraft[]> {
  return getAll<WorksheetDraft>('worksheetDrafts');
}
export async function saveWorksheetDraft(draft: WorksheetDraft): Promise<void> {
  await put('worksheetDrafts', draft);
}
export async function deleteWorksheetDraft(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('worksheetDrafts', 'readwrite');
      tx.objectStore('worksheetDrafts').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function addNote(note: PersonalNote): Promise<void> { await put('notes', note); }
export async function addReceipt(receipt: InkReceipt): Promise<void> { await put('receipts', receipt); }

export async function notesFor(publicationId: string): Promise<PersonalNote[]> {
  const notes = await getAll<PersonalNote>('notes');
  return notes.filter(note => note.publicationId === publicationId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function receiptsFor(publicationId: string): Promise<InkReceipt[]> {
  const receipts = await getAll<InkReceipt>('receipts');
  return receipts.filter(receipt => receipt.publicationId === publicationId).sort((a, b) => b.at.localeCompare(a.at));
}

export async function allBloomLayers(): Promise<BloomLayer[]> { return getAll<BloomLayer>('bloomLayers'); }
export async function bloomLayersFor(publicationId: string): Promise<BloomLayer[]> {
  return (await allBloomLayers()).filter(layer => layer.publicationId === publicationId).sort((a,b) => b.acceptedAt.localeCompare(a.acceptedAt));
}

/** The caller must explicitly accept a previously previewed packet. Original source and private notes are untouched. */
export async function acceptBloomLayer(publication: Publication, packet: BloomPacket): Promise<'added' | 'existing'> {
  const stable = structuredClone(packet);
  const layer: BloomLayer = {id:stable.id, publicationId:publication.id, acceptedAt:new Date().toISOString(),packet:stable};
  // Source IDs are immutable while present, storeImport uses add and restore refuses a different hash.
  await requireBloomSource(layer,publication,await sourceBlob(publication.id));
  const db = await openDatabase();
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction(['publications','sources','bloomLayers'],'readwrite');
      let outcome: 'added' | 'existing' = 'existing';
      let failure: Error | undefined;
      const store = tx.objectStore('bloomLayers');
      const p = tx.objectStore('publications').get(publication.id);
      p.onsuccess = () => {
        if (!p.result || !layerMatchesPublication(layer,p.result) || p.result.size !== publication.size) {
          failure = new Error('Publication changed before acceptance.'); tx.abort(); return;
        }
        const src = tx.objectStore('sources').get(publication.id);
        src.onsuccess = () => {
          if (!src.result?.blob || src.result.blob.size !== publication.size) {
            failure = new Error('Publication source is unavailable.');tx.abort();return;
          }
          const check = store.getAll();
          check.onsuccess = () => {
            try {
              if (newBloomLayers(check.result,[layer]).length) { store.add(layer); outcome = 'added'; }
            } catch (reason) {failure = reason instanceof Error ? reason : new Error(String(reason));tx.abort();}
          };
        };
      };
      tx.oncomplete = () => resolve(outcome);
      tx.onerror = () => reject(failure ?? tx.error ?? new Error('Transaction refused.'));
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Acceptance aborted.'));
    });
  } finally {db.close();}
}

/** Append only; the original packet and all previous review records are retained. */
export function appendWitnessReview(publicationId: string, layerId: string, witness: WitnessReview): Promise<void> {
  return appendLayerRecord(publicationId,layerId,'witness',witness);
}
export function appendHypothesisBranch(publicationId:string,layerId:string,branch:HypothesisBranch): Promise<void> {
  return appendLayerRecord(publicationId,layerId,'branch',branch);
}
async function appendLayerRecord(publicationId:string,layerId:string,kind:'witness'|'branch',record:WitnessReview|HypothesisBranch): Promise<void> {
  const stable=structuredClone(record);
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx = db.transaction('bloomLayers','readwrite');
      const store = tx.objectStore('bloomLayers');
      let failure: Error | undefined;
      const read = store.getAll();
      read.onsuccess = () => {
        try {
          const layer = (read.result as BloomLayer[]).find(l=>l.id===layerId && l.publicationId===publicationId);
          if (!layer) throw new Error('Unavailable contribution layer.');
          const ids=layer.packet.contributions.map(c=>c.id);
          let incoming:BloomLayer;
          if (kind==='witness' && validWitnessReview(stable,ids)) incoming={...layer,witnesses:[stable]};
          else if (kind==='branch' && validBranch(stable,ids)) incoming={...layer,branches:[stable]};
          else throw new Error('Invalid witness or hypothesis branch.');
          const merged = mergeBloomLayers(read.result,[incoming]);
          for (const update of merged.updates) store.put(update);
        } catch (reason) {failure=reason instanceof Error?reason:new Error(String(reason));tx.abort();}
      };
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(failure??tx.error??new Error('Witness refused.'));
      tx.onabort=()=>reject(failure??tx.error??new Error('Witness refused.'));
    });
  } finally {db.close();}
}

export async function removeBloomLayer(publicationId: string, layerId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction('bloomLayers','readwrite');
      const store = tx.objectStore('bloomLayers');
      const check = store.get(layerId);
      check.onsuccess = () => {if (check.result?.publicationId === publicationId) store.delete(layerId);};
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Removal aborted.'));
    });
  } finally {db.close();}
}

export async function deletePublication(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['publications', 'sources', 'notes', 'receipts', 'bloomLayers'], 'readwrite');
      tx.objectStore('publications').delete(id);
      tx.objectStore('sources').delete(id);
      // Read and delete dependents in the same write transaction, including new layers from another tab.
      for (const name of ['notes','receipts','bloomLayers']) {
        const store = tx.objectStore(name);
        const query = store.index('publicationId').openKeyCursor(IDBKeyRange.only(id));
        query.onsuccess = () => {
          const cursor = query.result;
          if (cursor) {store.delete(cursor.primaryKey);cursor.continue();}
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

/** Atomic merge: check conflicts inside the write transaction, including concurrent tabs. */
export async function restoreSnapshot(
  entries: { publication: Publication; source: Blob }[],
  notes: PersonalNote[],
  receipts: InkReceipt[],
  learningProgress: LearningProgress[] = [],
  worksheetDrafts: WorksheetDraft[] = [],
  bloomLayers: BloomLayer[] = []
): Promise<import('./backup').RestoreSummary> {
  // Existing same-ID sources are not replaced on restore. Verify their bytes for any restored layer.
  if (bloomLayers.length) {
    const current = new Map((await allPublications()).map(p => [p.id,p]));
    const verified = new Set<string>();
    for (const layer of bloomLayers) {
      const publication = current.get(layer.publicationId);
      if (publication && !verified.has(publication.id)) {
        await requireBloomSource(layer,publication,await sourceBlob(publication.id));
        verified.add(publication.id);
      }
    }
  }
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(['publications', 'sources', 'notes', 'receipts', 'learningProgress', 'worksheetDrafts', 'bloomLayers'], 'readwrite');
      const summary = { restored: 0, skipped: 0, notes: 0, receipts: 0, learningTrails: 0, worksheets: 0, bloomLayers: 0, witnessLayers: 0, branchLayers: 0 };
      let failure: Error | undefined;
      const publications = tx.objectStore('publications');
      const sources = tx.objectStore('sources');
      for (const entry of entries) {
        const check = publications.get(entry.publication.id);
        check.onsuccess = () => {
          const local = check.result as Publication | undefined;
          if (local) {
            if (local.hash !== entry.publication.hash || bloomLayers.some(layer => layer.publicationId === local.id && !layerMatchesPublication(layer,local))) {
              failure = new Error('A different local publication already has this backup ID. No changes were made.');
              tx.abort();
              return;
            }
            summary.skipped++;
          } else {
            publications.add(entry.publication);
            sources.add({ id: entry.publication.id, blob: entry.source });
            summary.restored++;
          }
        };
      }
      const merge = (name: StoreName, records: { id: string }[], count: 'notes' | 'receipts' | 'learningTrails' | 'worksheets') => {
        const store = tx.objectStore(name);
        for (const value of records) {
          const check = store.get(value.id);
          check.onsuccess = () => {
            if (check.result === undefined) {
              store.add(value);
              summary[count]++;
            }
          };
        }
      };
      merge('notes', notes, 'notes');
      merge('receipts', receipts, 'receipts');
      merge('learningProgress', learningProgress, 'learningTrails');
      merge('worksheetDrafts', worksheetDrafts, 'worksheets');
      if (bloomLayers.length) {
        const store = tx.objectStore('bloomLayers');
        const check = store.getAll();
        check.onsuccess = () => {
          try {
            const merged = mergeBloomLayers(check.result,bloomLayers);
            for (const layer of merged.adds) {store.add(layer);summary.bloomLayers++;}
            for (const layer of merged.updates) {
              const previous=(check.result as BloomLayer[]).find(l=>l.id===layer.id)!;
              store.put(layer);
              if ((layer.witnesses?.length??0)>(previous.witnesses?.length??0)) summary.witnessLayers++;
              if ((layer.branches?.length??0)>(previous.branches?.length??0)) summary.branchLayers++;
            }
          } catch (reason) {
            failure = reason instanceof Error ? reason : new Error(String(reason));tx.abort();
          }
        };
      }
      tx.oncomplete = () => resolve(summary);
      tx.onerror = () => reject(failure ?? tx.error ?? new Error('Transaction refused.'));
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Restore aborted.'));
    });
  } finally { db.close(); }
}
