import { useState } from 'react';
import type { WitnessReview, EvidenceClass, ReviewState } from '../lib/witness';
import { EVIDENCE_CLASSES, REVIEW_STATES, makeWitnessReview } from '../lib/witness';

export function WitnessPanel({contributionId, reviews, disabled, onAppend}: {
  contributionId: string; reviews: WitnessReview[]; disabled: boolean; onAppend: (review:WitnessReview)=>Promise<boolean>;
}) {
  const [reviewer,setReviewer]=useState('');
  const [classification,setClassification]=useState<EvidenceClass>('Unknown');
  const [state,setState]=useState<ReviewState|''>('');
  const [rationale,setRationale]=useState('');
  const [error,setError]=useState('');
  async function save() {
    if (!state||disabled) return;
    setError('');
    try {
      if (await onAppend(makeWitnessReview(contributionId,reviewer,classification,state,rationale))) {
        setRationale('');setState('');setClassification('Unknown');
      }
    } catch(e) {setError(String(e));}
  }
  return <section aria-label="GhostWitness local review">
    <h4>GhostWitness · local assessments</h4>
    <p>Classify the evidence separately from your review decision. These are self-described human judgments, not independent verification or authority. No external evidence is fetched.</p>
    {!reviews.length && <p>Evidence: Unknown · Review: not yet recorded.</p>}
    {reviews.map(r=><div key={r.id} className="note">
      <strong>{r.evidenceClass} · {r.state}</strong><p>{r.rationale}</p>
      <small>{r.reviewer} (self-described) · {r.recordedAt}</small>
    </div>)}
    <details><summary>Append a review (including dissent)</summary>
      <fieldset disabled={disabled}>
        <legend>Private local record; included in backups, not packet exports</legend>
        <label>Reviewer label<input maxLength={80} value={reviewer} onChange={e=>setReviewer(e.target.value)}/></label>
        <label>Evidence category<select value={classification} onChange={e=>setClassification(e.target.value as EvidenceClass)}>{EVIDENCE_CLASSES.map(c=><option key={c}>{c}</option>)}</select></label>
        <p>Observed: reported direct observation; Documented: reported supporting record; Proposed: hypothesis; Simulated: modeled result; Unknown: insufficient evidence. These labels are not proof.</p>
        <label>Review state<select value={state} onChange={e=>setState(e.target.value as ReviewState|'')}><option value="">Choose a review state</option>{REVIEW_STATES.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Rationale or evidence reference (plain text)<textarea maxLength={500} value={rationale} onChange={e=>setRationale(e.target.value)}/></label>
        <button type="button" disabled={!state||!reviewer.trim()||!rationale.trim()} onClick={()=>void save()}>Append local review</button>
      </fieldset>
    </details>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
