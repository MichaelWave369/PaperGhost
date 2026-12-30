import type { BloomPacket } from './bloom';
import { validateBloomPacket } from './bloom';
import { sha256 } from './backup';

export const READING_REQUEST='paperghost.reading-request.v1';
export const READING_RESPONSE='paperghost.reading-response.v1';
export const READING_MAX_REQUEST=48*1024;
export const READING_MAX_RESPONSE=16*1024;
export const READING_PURPOSES=['Interpret a passage','Challenge a claim','Explore an alternative','Practice understanding'] as const;
export type ReadingPurpose=typeof READING_PURPOSES[number];
export interface ReadingRequest {
  schema:typeof READING_REQUEST;
  id:string;
  createdAt:string;
  recipient:string;
  purpose:ReadingPurpose;
  question:string;
  scope:'one-contribution-review-only';
  packet:BloomPacket;
}
export interface ReadingResponse {
  schema:typeof READING_RESPONSE;
  id:string;
  createdAt:string;
  requestId:string;
  requestSha256:string;
  respondent:string;
  response:string;
  status:'unverified-contribution';
}
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const date=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const bounded=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
const record=(v:unknown,keys:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const size=(text:string)=>new TextEncoder().encode(text).length;
/** Strict UTF-8 preserves the exact input bytes for hash binding; no BOM stripping or replacement decoding. */
export async function readReadingFile(file:Blob,max:number):Promise<string> {
  if(file.size>max) throw new Error('Reading file too large.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
  if(text.startsWith('\uFEFF')||size(text)!==bytes.length) throw new Error('Use exact UTF-8 JSON without a byte order mark.');
  return text;
}
export function validReadingRequest(v:unknown):v is ReadingRequest {
  return record(v,['schema','id','createdAt','recipient','purpose','question','scope','packet'])&&v.schema===READING_REQUEST&&id(v.id)&&date(v.createdAt)&&bounded(v.recipient,100)&&READING_PURPOSES.some(p=>p===v.purpose)&&bounded(v.question,600)&&v.scope==='one-contribution-review-only'&&validateBloomPacket(v.packet)&&v.packet.contributions.length===1&&v.id!==v.packet.id&&v.packet.contributions.every(c=>c.id!==v.id)&&size(JSON.stringify(v))<=READING_MAX_REQUEST;
}
export function validReadingResponse(v:unknown):v is ReadingResponse {
  return record(v,['schema','id','createdAt','requestId','requestSha256','respondent','response','status'])&&v.schema===READING_RESPONSE&&id(v.id)&&date(v.createdAt)&&id(v.requestId)&&v.id!==v.requestId&&typeof v.requestSha256==='string'&&/^[a-f0-9]{64}$/.test(v.requestSha256)&&bounded(v.respondent,100)&&bounded(v.response,3000)&&v.status==='unverified-contribution'&&size(JSON.stringify(v))<=READING_MAX_RESPONSE;
}
/** Local creator passes a deliberate single-contribution draft, never a layer, backup, or source Blob. */
export function createReadingRequest(packet:BloomPacket,recipient:string,purpose:ReadingPurpose,question:string):string {
  const request:ReadingRequest={schema:READING_REQUEST,id:crypto.randomUUID(),createdAt:new Date().toISOString(),recipient:recipient.trim(),purpose,question:question.trim(),scope:'one-contribution-review-only',packet:structuredClone(packet)};
  if(!validReadingRequest(request)) throw new Error('Choose a single-contribution Bloom draft, recipient label, purpose and question.');
  const text=JSON.stringify(request,null,2);
  if(size(text)>READING_MAX_REQUEST) throw new Error('Request too large.');
  return text;
}
export async function inspectReadingRequest(text:string):Promise<{request:ReadingRequest;sha256:string}> {
  if(text.length>READING_MAX_REQUEST||size(text)>READING_MAX_REQUEST) throw new Error('Reading request too large.');
  const request:unknown=JSON.parse(text);
  if(!validReadingRequest(request)) throw new Error('Invalid reading request.');
  return {request,sha256:await sha256(new Blob([text]))};
}
export async function createReadingResponse(requestText:string,respondent:string,responseText:string):Promise<string> {
  const {request,sha256:requestSha256}=await inspectReadingRequest(requestText);
  const response:ReadingResponse={schema:READING_RESPONSE,id:crypto.randomUUID(),createdAt:new Date().toISOString(),requestId:request.id,requestSha256,respondent:respondent.trim(),response:responseText.trim(),status:'unverified-contribution'};
  if(!validReadingResponse(response)) throw new Error('Enter a respondent label and bounded response.');
  const text=JSON.stringify(response,null,2);
  if(size(text)>READING_MAX_RESPONSE) throw new Error('Response too large.');
  return text;
}
export async function inspectReadingResponse(text:string,requestText:string):Promise<ReadingResponse> {
  if(text.length>READING_MAX_RESPONSE||size(text)>READING_MAX_RESPONSE) throw new Error('Reading response too large.');
  const response:unknown=JSON.parse(text);
  if(!validReadingResponse(response)) throw new Error('Invalid reading response.');
  const {request,sha256:requestSha256}=await inspectReadingRequest(requestText);
  if(response.requestId!==request.id||response.requestSha256!==requestSha256||response.id===request.packet.id||request.packet.contributions.some(c=>c.id===response.id)) throw new Error('Response is not bound to this exact request.');
  return response;
}
