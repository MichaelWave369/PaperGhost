import {describe,it,expect} from 'vitest';
import {prepareHomeHandoff,inspectHomeHandoff,HOME_HANDOFF_MAX} from './homeBridge';
import {BLOOM_SCHEMA} from './bloom';
import type {BloomPacket} from './bloom';
import {createReadingRequest,createReadingResponse} from './readingHandoff';
import {preparePressroomDraft,pressroomJSON} from './pressroom';
import {sha256} from './backup';

const packet=():BloomPacket=>({schema:BLOOM_SCHEMA,id:crypto.randomUUID(),createdAt:new Date().toISOString(),source:{format:'text',sha256:'a'.repeat(64)},contributor:'Fixture',rights:'recipient-review-only',contributions:[{id:crypto.randomUUID(),anchor:{kind:'text-location',sourceSha256:'a'.repeat(64),start:0,end:1},text:'One selected Φ note.'}]});
const blob=(text:string)=>new Blob([text]);
const draft=()=>pressroomJSON(preparePressroomDraft({kind:'Field guide',title:'Observe',author:'Fixture',introduction:'Start here.',sections:[{heading:'One',body:'An observation.'}],nextStep:'Try again.'}));
describe('R19 Home manual interoperability envelope',()=>{
  it('preserves exact portable bytes and declares review-only destinations, never authority',async()=>{
    const cases=[[JSON.stringify(packet()),'R22 TMC memory review'],[createReadingRequest(packet(),'Fixture','Challenge a claim','Question?'),'R35 Vessie Council review'],[draft(),'Commons publication review']];
    for(const [source,destination] of cases){
      const result=await inspectHomeHandoff(blob(await prepareHomeHandoff(blob(source))));
      expect(result.destination).toBe(destination);expect(result.authority).toBe('none');
      expect(result.mode).toBe('manual-review-only');expect(result.payload.text).toBe(source);
      expect(result.payload.bytes).toBe(blob(source).size);expect(result.payload.sha256).toBe(await sha256(blob(source)));
    }
  });
  it('refuses unsupported schemas, extra private fields, whole backups and unpaired responses',async()=>{
    const input=createReadingRequest(packet(),'Fixture','Challenge a claim','Question?');
    for(const t of [JSON.stringify({schema:'backup',notes:[]}),JSON.stringify({...packet(),witnesses:['private']}),JSON.stringify({...packet(),fileName:'secret'}),await createReadingResponse(input,'Fixture','Reply')]){
      await expect(prepareHomeHandoff(blob(t))).rejects.toThrow();
    }
    await expect(prepareHomeHandoff(blob(await prepareHomeHandoff(blob(draft()))))).rejects.toThrow('Unsupported');
  });
  it('refuses tampered hash, count, destination, mode, permission and extra fields',async()=>{
    const original=JSON.parse(await prepareHomeHandoff(blob(JSON.stringify(packet()))));
    for(const changed of [{...original,authority:'approved'},{...original,mode:'dispatch'},{...original,destination:'R35 Vessie Council review'},{...original,signature:'fake'},{...original,payload:{...original.payload,bytes:0}},{...original,payload:{...original.payload,sha256:'b'.repeat(64)}},{...original,payload:{...original.payload,schema:'paperghost.pressroom.v1'}},{...original,payload:{...original.payload,text:JSON.stringify(packet())}}]){
      await expect(inspectHomeHandoff(blob(JSON.stringify(changed)))).rejects.toThrow();
    }
  });
  it('refuses duplicate keys, alternate serialization, malformed UTF8, BOM and oversized envelope',async()=>{
    const source=JSON.stringify(packet());
    await expect(prepareHomeHandoff(blob(source.replace('{"schema"','{"schema":"ignored","schema"')))).rejects.toThrow('exact');
    await expect(prepareHomeHandoff(blob(source+'\n'))).rejects.toThrow('exact');
    await expect(prepareHomeHandoff(new Blob([new Uint8Array([255])]))).rejects.toThrow();
    await expect(prepareHomeHandoff(blob('\uFEFF'+source))).rejects.toThrow();
    await expect(inspectHomeHandoff(blob('x'.repeat(HOME_HANDOFF_MAX+1)))).rejects.toThrow('large');
    const envelope=await prepareHomeHandoff(blob(source));
    await expect(inspectHomeHandoff(blob(envelope.replace('"authority": "none"','"authority": "approved", "authority": "none"')))).rejects.toThrow('exact');
  });
  it('does not treat payload text as instructions or fetch linked content',async()=>{
    const source=JSON.stringify({...packet(),contributions:[{...packet().contributions[0],text:'<script>bad()</script> https://example.invalid/secret'}]});
    const text=await prepareHomeHandoff(blob(source));const result=await inspectHomeHandoff(blob(text));
    expect(result.payload.text).toBe(source);expect(result.authority).toBe('none');
  });
});
