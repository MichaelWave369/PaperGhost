import { BLOOM_SCHEMA, BLOOM_MAX_BYTES, parseBloomPacket } from './bloom';
import { READING_REQUEST, READING_MAX_REQUEST, inspectReadingRequest, readReadingFile } from './readingHandoff';
import { PRESSROOM_SCHEMA, PRESSROOM_MAX_BYTES, parsePressroomDraft } from './pressroom';
import { sha256 } from './backup';

export const HOME_HANDOFF_SCHEMA='paperghost.home-handoff.v1';
export const HOME_HANDOFF_MAX=512*1024;
export const HOME_CAPABILITIES={
  [BLOOM_SCHEMA]:{destination:'R22 TMC memory review',mode:'manual-review-only',maxBytes:BLOOM_MAX_BYTES},
  [READING_REQUEST]:{destination:'R35 Vessie Council review',mode:'manual-review-only',maxBytes:READING_MAX_REQUEST},
  [PRESSROOM_SCHEMA]:{destination:'Commons publication review',mode:'manual-review-only',maxBytes:PRESSROOM_MAX_BYTES},
} as const;
type PayloadSchema=keyof typeof HOME_CAPABILITIES;
export interface HomeHandoff {
  schema:typeof HOME_HANDOFF_SCHEMA;
  destination:string;
  mode:'manual-review-only';
  authority:'none';
  payload:{schema:PayloadSchema;bytes:number;sha256:string;text:string};
}
const size=(s:string)=>new TextEncoder().encode(s).length;
const record=(v:unknown,k:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
function exactJSON(text:string,max:number):unknown {
  if(text.length>max||size(text)>max)throw new Error('File exceeds size limit.');
  const v:unknown=JSON.parse(text);
  // Recognize the compact and two-space forms emitted by PaperGhost itself.
  // Reject ambiguous duplicate keys and alternate encodings instead of normalizing them.
  if(text!==JSON.stringify(v)&&text!==JSON.stringify(v,null,2))throw new Error('Use an exact PaperGhost JSON export (compact or two-space form).');
  return v;
}
async function inspectPayload(text:string):Promise<HomeHandoff['payload']> {
  const v=exactJSON(text,BLOOM_MAX_BYTES);
  if(!v||typeof v!=='object'||!('schema' in v)||typeof v.schema!=='string'||!Object.hasOwn(HOME_CAPABILITIES,v.schema))throw new Error('Unsupported handoff payload.');
  const schema=v.schema as PayloadSchema;
  if(size(text)>HOME_CAPABILITIES[schema].maxBytes)throw new Error('Payload exceeds size limit.');
  if(schema===BLOOM_SCHEMA)parseBloomPacket(text);
  else if(schema===READING_REQUEST)await inspectReadingRequest(text);
  else parsePressroomDraft(text);
  return {schema,bytes:size(text),sha256:await sha256(new Blob([text])),text};
}
/** One explicit portable JSON file, not a library, source, history, authority or executable. */
export async function prepareHomeHandoff(file:Blob):Promise<string> {
  const payload=await inspectPayload(await readReadingFile(file,BLOOM_MAX_BYTES));
  const envelope:HomeHandoff={schema:HOME_HANDOFF_SCHEMA,destination:HOME_CAPABILITIES[payload.schema].destination,mode:'manual-review-only',authority:'none',payload};
  const text=JSON.stringify(envelope,null,2);
  if(size(text)>HOME_HANDOFF_MAX)throw new Error('Envelope exceeds size limit.');
  return text;
}
export async function inspectHomeHandoff(file:Blob):Promise<HomeHandoff> {
  const text=await readReadingFile(file,HOME_HANDOFF_MAX);
  const v=exactJSON(text,HOME_HANDOFF_MAX);
  if(!record(v,['schema','destination','mode','authority','payload'])||v.schema!==HOME_HANDOFF_SCHEMA||v.mode!=='manual-review-only'||v.authority!=='none'||!record(v.payload,['schema','bytes','sha256','text'])||typeof v.payload.text!=='string')throw new Error('Invalid handoff envelope.');
  const payload=await inspectPayload(v.payload.text);
  if(v.destination!==HOME_CAPABILITIES[payload.schema].destination||v.payload.schema!==payload.schema||v.payload.bytes!==payload.bytes||v.payload.sha256!==payload.sha256)throw new Error('Handoff payload or routing declaration mismatch.');
  return {schema:HOME_HANDOFF_SCHEMA,destination:HOME_CAPABILITIES[payload.schema].destination,mode:'manual-review-only',authority:'none',payload};
}
