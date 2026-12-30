import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { allBloomLayers, allPublications, notesFor, receiptsFor, sourceBlob, allLearningProgress, allWorksheetDrafts } from './db';

describe('R14 v3 to v4 additive migration',()=>{
  it('preserves every previous store and creates an empty Bloom store',async()=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const r=indexedDB.open('paperghost-local',3);
      r.onupgradeneeded=()=>{
        for(const name of ['publications','sources','notes','receipts','learningProgress','worksheetDrafts']){
          const store=r.result.createObjectStore(name,{keyPath:'id'});
          if(name==='notes'||name==='receipts') store.createIndex('publicationId','publicationId');
        }
      };
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    const p={id:'legacy-v3',title:'Legacy',page:3,updatedAt:'2026-12-29'};
    const n={id:'legacy-note',publicationId:p.id,text:'original margin',createdAt:'2026-12-29'};
    const r={id:'legacy-receipt',publicationId:p.id,detail:'old receipt',at:'2026-12-29'};
    const progress={id:'old-trail',completedStepIds:['one'],updatedAt:'2026-12-29',reflections:{one:'keep private'}};
    const draft={id:'old-worksheet',content:'old worksheet',updatedAt:'2026-12-29',templateRevision:1};
    try {
      await new Promise<void>((resolve,reject)=>{
        const tx=db.transaction(Array.from(db.objectStoreNames),'readwrite');
        tx.objectStore('publications').add(p);
        tx.objectStore('sources').add({id:p.id,blob:new Blob(['immutable original'])});
        tx.objectStore('notes').add(n);
        tx.objectStore('receipts').add(r);
        tx.objectStore('learningProgress').add(progress);
        tx.objectStore('worksheetDrafts').add(draft);
        tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
      });
    } finally {db.close();}
    expect(await allPublications()).toEqual([p]);
    expect(await (await sourceBlob(p.id)).text()).toBe('immutable original');
    expect(await notesFor(p.id)).toEqual([n]);
    expect(await receiptsFor(p.id)).toEqual([r]);
    expect(await allLearningProgress()).toEqual([progress]);
    expect(await allWorksheetDrafts()).toEqual([draft]);
    expect(await allBloomLayers()).toEqual([]);
  });
});
