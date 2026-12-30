import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { allBloomLayers, appendHypothesisBranch, notesFor, sourceBlob } from './db';
import { makeWitnessReview } from './witness';
import { makeBranch } from './discovery';
import { BLOOM_SCHEMA, bloomMarkdown } from './bloom';
import type { BloomLayer } from './bloomLayers';
import { sha256 } from './backup';

describe('R16 additive v5 to v6 migration',()=>{
  it('preserves an original layer, witness and private notes; old database version cannot reopen',async()=>{
    const source=new Blob(['Migration fixture']);
    const publicationId=crypto.randomUUID(), id=crypto.randomUUID(), contributionId=crypto.randomUUID(), at=new Date().toISOString(), hash=await sha256(source);
    const witness=makeWitnessReview(contributionId,'Reader','Unknown','Challenged','Private dissent sentinel');
    const layer:BloomLayer={id,publicationId,acceptedAt:at,packet:{schema:BLOOM_SCHEMA,id,createdAt:at,source:{sha256:hash,format:'text'},contributor:'Original reader',rights:'recipient-review-only',contributions:[{id:contributionId,anchor:{kind:'text-location',sourceSha256:hash,start:0,end:1},text:'Original statement.'}]},witnesses:[witness]};
    const note={id:crypto.randomUUID(),publicationId,text:'Original private note',createdAt:at};
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const req=indexedDB.open('paperghost-local',5);
      req.onupgradeneeded=()=>{
        for(const name of ['publications','sources','notes','receipts','learningProgress','worksheetDrafts','bloomLayers']){
          const store=req.result.createObjectStore(name,{keyPath:'id'});
          if(['notes','receipts','bloomLayers'].includes(name)) store.createIndex('publicationId','publicationId');
        }
      };
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    try {
      await new Promise<void>((resolve,reject)=>{
        const tx=db.transaction(['sources','notes','bloomLayers'],'readwrite');
        tx.objectStore('sources').add({id:publicationId,blob:source});
        tx.objectStore('notes').add(note);tx.objectStore('bloomLayers').add(layer);
        tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
      });
    } finally {db.close();}
    expect(await allBloomLayers()).toEqual([layer]);
    expect(await notesFor(publicationId)).toEqual([note]);
    expect(await (await sourceBlob(publicationId)).text()).toBe(await source.text());
    const branch=makeBranch(contributionId,'Learning','Evidence','Proposed connection','Hypothesis sentinel','Counterexample');
    await appendHypothesisBranch(publicationId,id,branch);
    const [stored]=await allBloomLayers();
    expect(stored.packet).toEqual(layer.packet);
    expect(stored.branches).toEqual([branch]);
    expect(stored.witnesses).toEqual([witness]);
    expect(bloomMarkdown(stored.packet)).not.toContain(witness.rationale);
    expect(JSON.stringify(stored.packet)).not.toContain(witness.rationale);
    await expect(new Promise((resolve,reject)=>{
      const req=indexedDB.open('paperghost-local',5);
      req.onerror=()=>reject(req.error);req.onsuccess=()=>{req.result.close();resolve(true);};
    })).rejects.toMatchObject({name:'VersionError'});
  });
});
