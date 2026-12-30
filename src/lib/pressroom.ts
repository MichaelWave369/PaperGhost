export const PRESSROOM_SCHEMA='paperghost.pressroom.v1';
export const PRESSROOM_MAX_BYTES=96*1024;
export const PRESSROOM_MAX_SECTIONS=6;
export const PRESSROOM_KINDS=['Field guide','Mini-zine'] as const;
export type PressroomKind=typeof PRESSROOM_KINDS[number];
export interface PressroomSection {heading:string;body:string;}
export interface PressroomDraft {
  schema:typeof PRESSROOM_SCHEMA;
  id:string;
  createdAt:string;
  kind:PressroomKind;
  title:string;
  author:string;
  introduction:string;
  sections:PressroomSection[];
  nextStep:string;
  rights:'author-review-only';
}
const keys=(v:unknown,expected:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));
const bounded=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
const byteLength=(v:string)=>new TextEncoder().encode(v).length;
export function validPressroomDraft(v:unknown):v is PressroomDraft {
  return keys(v,['schema','id','createdAt','kind','title','author','introduction','sections','nextStep','rights'])&&
    v.schema===PRESSROOM_SCHEMA&&typeof v.id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v.id)&&
    typeof v.createdAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.createdAt)&&Number.isFinite(Date.parse(v.createdAt))&&new Date(v.createdAt).toISOString()===v.createdAt&&
    PRESSROOM_KINDS.some(k=>k===v.kind)&&bounded(v.title,120)&&bounded(v.author,100)&&bounded(v.introduction,1500)&&bounded(v.nextStep,800)&&v.rights==='author-review-only'&&
    Array.isArray(v.sections)&&v.sections.length>=1&&v.sections.length<=PRESSROOM_MAX_SECTIONS&&v.sections.every(s=>keys(s,['heading','body'])&&bounded(s.heading,100)&&bounded(s.body,2000))&&byteLength(JSON.stringify(v))<=PRESSROOM_MAX_BYTES;
}
export function preparePressroomDraft(input:Pick<PressroomDraft,'kind'|'title'|'author'|'introduction'|'sections'|'nextStep'>):PressroomDraft {
  // Project only explicit human-authored fields. Never accept source objects, files or entire shelves.
  const draft:PressroomDraft={schema:PRESSROOM_SCHEMA,id:crypto.randomUUID(),createdAt:new Date().toISOString(),kind:input.kind,title:input.title.trim(),author:input.author.trim(),introduction:input.introduction.trim(),sections:input.sections.map(s=>({heading:s.heading.trim(),body:s.body.trim()})),nextStep:input.nextStep.trim(),rights:'author-review-only'};
  if(!validPressroomDraft(draft))throw new Error('Complete the title, author label, introduction, 1–6 sections and a next step within the limits.');
  return draft;
}
export function parsePressroomDraft(text:string):PressroomDraft {
  if(text.length>PRESSROOM_MAX_BYTES||byteLength(text)>PRESSROOM_MAX_BYTES)throw new Error('Pressroom draft too large.');
  const v:unknown=JSON.parse(text);
  if(!validPressroomDraft(v))throw new Error('Invalid Pressroom draft.');
  return v;
}
export function pressroomJSON(draft:PressroomDraft):string {
  if(!validPressroomDraft(draft))throw new Error('Invalid Pressroom draft.');
  const text=JSON.stringify(draft,null,2);
  if(byteLength(text)>PRESSROOM_MAX_BYTES)throw new Error('Pressroom draft too large.');
  return text;
}
function literal(text:string):string {return text.split(/\r\n|\r|\n/).map(line=>'    '+line).join('\n');}
export function pressroomMarkdown(draft:PressroomDraft):string {
  if(!validPressroomDraft(draft))throw new Error('Invalid Pressroom draft.');
  return '# '+draft.kind+'\n\nTitle:\n\n'+literal(draft.title)+'\n\nAuthor label (self-described):\n\n'+literal(draft.author)+'\n\n## Introduction\n\n'+literal(draft.introduction)+'\n\n'+draft.sections.map((s,i)=>'## Section '+(i+1)+'\n\n'+literal(s.heading)+'\n\n'+literal(s.body)).join('\n\n')+'\n\n## Try next\n\n'+literal(draft.nextStep)+'\n\nAuthor review only. No claim of verification or publication rights.\n';
}
const htmlEscape=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Standalone printable document, no JS, links, external resources or active user HTML. */
export function pressroomPrintHTML(draft:PressroomDraft):string {
  if(!validPressroomDraft(draft))throw new Error('Invalid Pressroom draft.');
  const e=htmlEscape;
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+e(draft.title)+'</title><style>@page{margin:18mm}*{box-sizing:border-box}body{max-width:44rem;margin:2rem auto;padding:0 1rem;font-family:Georgia,serif;color:#111;background:#fff;line-height:1.55}h1,h2,p,small{overflow-wrap:anywhere;white-space:pre-wrap}h1{font-size:2.5rem;line-height:1.15;margin-bottom:.45rem}h2{font-size:1.35rem;break-after:avoid;margin-top:1.7rem}header{border-bottom:2px solid;padding-bottom:1rem}.kicker{font:700 .8rem system-ui;letter-spacing:.12em;text-transform:uppercase}footer{border-top:1px solid;margin-top:2rem;padding-top:.7rem;font:12px system-ui}p{orphans:3;widows:3}@media print{body{margin:0;max-width:none;padding:0}h1{font-size:26pt}}</style></head><body><main><header><p class="kicker">PaperGhost · '+draft.kind+'</p><h1>'+e(draft.title)+'</h1><p>By '+e(draft.author)+' (self-described)</p></header><section><h2>Introduction</h2><p>'+e(draft.introduction)+'</p></section>'+draft.sections.map(s=>'<section><h2>'+e(s.heading)+'</h2><p>'+e(s.body)+'</p></section>').join('')+'<section><h2>Try next</h2><p>'+e(draft.nextStep)+'</p></section><footer>Author review only · No verified authorship, factual accuracy or publication permission is asserted.</footer></main></body></html>\n';
}
