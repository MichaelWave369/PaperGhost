import { useState } from 'react';
import type { PersonalNote } from '../types';
import type { BloomLayer } from '../lib/bloomLayers';
import { conceptConnections, searchDiscovery, makeBranch } from '../lib/discovery';
import type { HypothesisBranch } from '../lib/discovery';

export function DiscoveryDesk({publicationId,notes,layers}:{publicationId:string;notes:PersonalNote[];layers:BloomLayer[]}) {
  const [query,setQuery]=useState('');
  const [submitted,setSubmitted]=useState('');
  const {hits,truncated}=searchDiscovery(publicationId,submitted,notes,layers);
  const concepts=conceptConnections(publicationId,layers);
  return <section aria-label="Local discovery">
    <h3>Discovery Desk</h3>
    <p>Search only this open publication’s saved notes, accepted contributions, witness rationales and hypothesis branches. No full-document scan, remote search, or saved search history.</p>
    <form onSubmit={e=>{e.preventDefault();setSubmitted(query);}}>
      <label>Local text or concept<input value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);setSubmitted('');}}/></label>
      <button type="submit" disabled={!query.trim()}>Search this publication</button> <button type="button" onClick={()=>{setQuery('');setSubmitted('');}}>Clear</button>
    </form>
    {submitted.trim()&&<div aria-live="polite"><p>{hits.length} matching records{truncated?' (first 50; refine your query)':''}.</p>
      {hits.map(h=><article className="note" key={h.kind+':'+h.id}><strong>{h.kind} · {h.label}</strong><p>{h.excerpt}</p><small>{h.id}{h.layerId?' · Layer '+h.layerId:''}{h.contributionId?' · Contribution '+h.contributionId:''}</small></article>)}
    </div>}
    <h4>Explicit concept connections</h4><p>Shared labels connect separately proposed branches; they are not inferred evidence or consensus. Select a concept to search the local records.</p>
    {!concepts.length&&<p>No concept connections yet. Create a hypothesis from an accepted contribution below.</p>}
    {concepts.map(c=><button type="button" key={c.concept} onClick={()=>{setQuery(c.concept);setSubmitted(c.concept);}}>{c.concept} ({c.branchIds.length})</button>)}
  </section>;
}
export function BranchPanel({contributionId,branches,disabled,onAppend}:{contributionId:string;branches:HypothesisBranch[];disabled:boolean;onAppend:(record:HypothesisBranch)=>Promise<boolean>}) {
  const [first,setFirst]=useState('');
  const [second,setSecond]=useState('');
  const [relation,setRelation]=useState('');
  const [hypothesis,setHypothesis]=useState('');
  const [check,setCheck]=useState('');
  const [error,setError]=useState('');
  async function save() {
    if(disabled) return;
    setError('');
    try {
      if(await onAppend(makeBranch(contributionId,first,second,relation,hypothesis,check))) {
        setFirst('');setSecond('');setRelation('');setHypothesis('');setCheck('');
      }
    } catch(e) {setError(String(e));}
  }
  return <section aria-label="Independent hypothesis branches">
    <h4>Hypothesis branches · proposed, unverified</h4>
    {branches.map(b=><article className="note" key={b.id}><strong>{b.concepts.join(' ↔ ')}</strong><p>{b.relation}</p><p>Hypothesis: {b.hypothesis}</p><p>What would challenge it: {b.disconfirmingCheck}</p><small>Branch {b.id} · {b.createdAt}</small></article>)}
    <details><summary>Explore an independent hypothesis</summary>
      <fieldset disabled={disabled}>
        <legend>Private local branch. Does not modify the contribution or its evidence reviews.</legend>
        <label>Concept A<input maxLength={60} value={first} onChange={e=>setFirst(e.target.value)}/></label>
        <label>Concept B<input maxLength={60} value={second} onChange={e=>setSecond(e.target.value)}/></label>
        <label>Proposed relationship<input maxLength={160} value={relation} onChange={e=>setRelation(e.target.value)}/></label>
        <label>Hypothesis<textarea maxLength={400} value={hypothesis} onChange={e=>setHypothesis(e.target.value)}/></label>
        <label>What would disconfirm or challenge it?<textarea maxLength={400} value={check} onChange={e=>setCheck(e.target.value)}/></label>
        <button type="button" disabled={![first,second,relation,hypothesis,check].every(x=>x.trim())} onClick={()=>void save()}>Append separate branch</button>
      </fieldset>
    </details>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
