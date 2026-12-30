import { describe,it,expect } from 'vitest';
import type { BloomPacket } from './bloom';
import { BLOOM_SCHEMA } from './bloom';
import { createReadingRequest, createReadingResponse, inspectReadingRequest, inspectReadingResponse, readReadingFile, READING_MAX_REQUEST, READING_MAX_RESPONSE } from './readingHandoff';
import { sha256 } from './backup';
function fixture():BloomPacket {
  const hash='a'.repeat(64);
  return {schema:BLOOM_SCHEMA,id:crypto.randomUUID(),createdAt:new Date().toISOString(),source:{sha256:hash,format:'text'},contributor:'Fixture reader',rights:'recipient-review-only',contributions:[{id:crypto.randomUUID(),anchor:{kind:'text-location',sourceSha256:hash,start:0,end:1},text:'One chosen note.'}]};
}
describe('R17 explicit cooperative reading exchange',()=>{
  it('exports only the chosen packet and explicit recipient purpose/question; does not mutate original',async()=>{
    const packet=fixture(), copy=structuredClone(packet);
    const text=createReadingRequest(packet,'Collaborator','Challenge a claim','What would count as contrary evidence?');
    const result=await inspectReadingRequest(text);
    expect(result.request.packet).toEqual(copy);expect(packet).toEqual(copy);
    expect(result.request.scope).toBe('one-contribution-review-only');
    expect(result.sha256).toBe(await sha256(new Blob([text])));
    expect(text).not.toContain('fileName');expect(text).not.toContain('witnesses');expect(text).not.toContain('branches');
    expect(Object.keys(result.request).sort()).toEqual(['createdAt','id','packet','purpose','question','recipient','schema','scope']);
  });
  it('refuses multi-contribution requests, injected fields, unsupported purpose and oversized content',async()=>{
    const packet=fixture();
    expect(()=>createReadingRequest({...packet,contributions:[packet.contributions[0],{...packet.contributions[0],id:crypto.randomUUID()}]},'R','Challenge a claim','Question')).toThrow('single-contribution');
    const text=createReadingRequest(packet,'R','Practice understanding','Question');
    const raw=JSON.parse(text);
    await expect(inspectReadingRequest(JSON.stringify({...raw,exec:'do not execute'}))).rejects.toThrow('Invalid');
    await expect(inspectReadingRequest(JSON.stringify({...raw,purpose:'Run tools'}))).rejects.toThrow('Invalid');
    await expect(inspectReadingRequest(JSON.stringify({...raw,packet:{...packet,witnesses:[{private:'secret'}]}}))).rejects.toThrow('Invalid');
    await expect(inspectReadingRequest('x'.repeat(READING_MAX_REQUEST+1))).rejects.toThrow('large');
    expect(()=>createReadingRequest(packet,'R','Challenge a claim','x'.repeat(601))).toThrow();
  });
  it('binds a separate unverified response to exact request bytes and refuses changes',async()=>{
    const original=createReadingRequest(fixture(),'Recipient','Explore an alternative','Question');
    const response=await createReadingResponse(original,'Self-described responder','Alternative interpretation.');
    const parsed=await inspectReadingResponse(response,original);
    expect(parsed.status).toBe('unverified-contribution');
    expect(parsed.requestSha256).toBe(await sha256(new Blob([original])));
    expect(response).not.toContain('packet');
    await expect(inspectReadingResponse(response,JSON.stringify(JSON.parse(original)))).rejects.toThrow('exact request');
    await expect(inspectReadingResponse(response,createReadingRequest(fixture(),'Recipient','Explore an alternative','Question'))).rejects.toThrow('exact request');
    await expect(inspectReadingResponse(JSON.stringify({...parsed,signature:'invented'}),original)).rejects.toThrow('Invalid');
    await expect(inspectReadingResponse('x'.repeat(READING_MAX_RESPONSE+1),original)).rejects.toThrow('large');
    await expect(createReadingResponse(original,'R','')).rejects.toThrow('bounded response');
  });
  it('preserves UTF8 bytes or refuses malformed encoding and BOM',async()=>{
    const text=createReadingRequest(fixture(),'Φ Reader','Interpret a passage','What is the meaning?');
    const bytes=new TextEncoder().encode(text);
    expect(await readReadingFile(new Blob([bytes]),READING_MAX_REQUEST)).toBe(text);
    await expect(readReadingFile(new Blob([new Uint8Array([0xff,0xfe])]),READING_MAX_REQUEST)).rejects.toThrow();
    await expect(readReadingFile(new Blob([new Uint8Array([0xef,0xbb,0xbf]),bytes]),READING_MAX_REQUEST)).rejects.toThrow('byte order mark');
    await expect(readReadingFile(new Blob([bytes]),1)).rejects.toThrow('large');
  });
});
