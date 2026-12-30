import type { PersonalNote } from '../types';
import type { BloomLayer } from './bloomLayers';

export const MAX_BRANCHES = 12;
export const MAX_DISCOVERY_RESULTS = 50;
export interface HypothesisBranch {
  id: string;
  contributionId: string;
  concepts: [string,string];
  relation: string;
  hypothesis: string;
  disconfirmingCheck: string;
  createdAt: string;
}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const bounded=(v:unknown,max:number): v is string=>typeof v==='string' && !!v.trim() && v.length<=max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
export const conceptKey=(value:string)=>value.trim().normalize('NFKC').toLocaleLowerCase('en-US');
export function validBranch(value:unknown,contributionIds:readonly string[]): value is HypothesisBranch {
  if (!value||typeof value!=='object'||Array.isArray(value)) return false;
  const v=value as Record<string,unknown>;
  const keys=['id','contributionId','concepts','relation','hypothesis','disconfirmingCheck','createdAt'];
  return Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))&&
    typeof v.id==='string'&&UUID.test(v.id)&&typeof v.contributionId==='string'&&contributionIds.includes(v.contributionId)&&
    Array.isArray(v.concepts)&&v.concepts.length===2&&v.concepts.every(c=>bounded(c,60))&&conceptKey(v.concepts[0])!==conceptKey(v.concepts[1])&&
    bounded(v.relation,160)&&bounded(v.hypothesis,400)&&bounded(v.disconfirmingCheck,400)&&
    typeof v.createdAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.createdAt)&&Number.isFinite(Date.parse(v.createdAt))&&new Date(v.createdAt).toISOString()===v.createdAt;
}
export function makeBranch(contributionId:string, first:string, second:string, relation:string, hypothesis:string, disconfirmingCheck:string): HypothesisBranch {
  const branch:HypothesisBranch={id:crypto.randomUUID(),contributionId,concepts:[first.trim(),second.trim()],relation:relation.trim(),hypothesis:hypothesis.trim(),disconfirmingCheck:disconfirmingCheck.trim(),createdAt:new Date().toISOString()};
  if (!validBranch(branch,[contributionId])) throw new Error('Use two different concepts and a bounded relation, hypothesis and disconfirming check.');
  return branch;
}
export interface DiscoveryHit {
  id:string;
  kind:'Personal note'|'Contribution'|'Witness'|'Hypothesis';
  label:string;
  excerpt:string;
  layerId?:string;
  contributionId?:string;
}
/** Explicit current-publication literal search; no source bytes, persistence, telemetry, or external lookup. */
export function searchDiscovery(publicationId:string, query:string, notes:readonly PersonalNote[], layers:readonly BloomLayer[]): {hits:DiscoveryHit[]; truncated:boolean} {
  const term=conceptKey(query);
  if (!term || query.length>100) return {hits:[],truncated:false};
  const hits:DiscoveryHit[]=[];
  let truncated=false;
  function consider(hit:DiscoveryHit,text:string) {
    const folded=conceptKey(text);
    if (!folded.includes(term)) return;
    if (hits.length>=MAX_DISCOVERY_RESULTS) {truncated=true;return;}
    // Bounded, literal excerpt: avoid derived HTML and never return full source.
    const index=text.toLocaleLowerCase('en-US').indexOf(query.trim().toLocaleLowerCase('en-US'));
    const start=Math.max(0,index-55);
    hits.push({...hit,excerpt:(start?'…':'')+text.slice(start,start+180)+(text.length>start+180?'…':'')});
  }
  for(const n of notes) if(n.publicationId===publicationId) consider({id:n.id,kind:'Personal note',label:'Private margin note',excerpt:''},n.text);
  for(const l of layers) if(l.publicationId===publicationId) {
    for(const c of l.packet.contributions) consider({id:c.id,kind:'Contribution',label:l.packet.contributor+' (self-described)',excerpt:'',layerId:l.id,contributionId:c.id},c.text);
    for(const w of l.witnesses??[]) consider({id:w.id,kind:'Witness',label:w.evidenceClass+' · '+w.state,excerpt:'',layerId:l.id,contributionId:w.contributionId},w.rationale);
    for(const b of l.branches??[]) consider({id:b.id,kind:'Hypothesis',label:b.concepts.join(' ↔ ')+' (proposed)',excerpt:'',layerId:l.id,contributionId:b.contributionId},[...b.concepts,b.relation,b.hypothesis,b.disconfirmingCheck].join(' · '));
  }
  return {hits,truncated};
}
/** Explicit labels group matching concepts across independent branches; no inferred or certified links. */
export function conceptConnections(publicationId:string,layers:readonly BloomLayer[]): {concept:string; branchIds:string[]}[] {
  const groups=new Map<string,{concept:string;branchIds:string[]}>();
  for(const l of layers) if(l.publicationId===publicationId) for(const b of l.branches??[]) for(const concept of b.concepts) {
    const key=conceptKey(concept), group=groups.get(key)??{concept,branchIds:[]};
    group.branchIds.push(b.id);groups.set(key,group);
  }
  return [...groups.values()].sort((a,b)=>conceptKey(a.concept).localeCompare(conceptKey(b.concept)));
}
