export const EVIDENCE_CLASSES = ['Observed','Documented','Proposed','Simulated','Unknown'] as const;
export const REVIEW_STATES = ['Reviewed','Challenged','Needs evidence'] as const;
export const MAX_WITNESSES = 24;
export type EvidenceClass = typeof EVIDENCE_CLASSES[number];
export type ReviewState = typeof REVIEW_STATES[number];
export interface WitnessReview {
  id: string;
  contributionId: string;
  reviewer: string;
  evidenceClass: EvidenceClass;
  state: ReviewState;
  rationale: string;
  recordedAt: string;
}
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const bounded = (v: unknown,max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
export function validWitnessReview(value: unknown, contributionIds: readonly string[]): value is WitnessReview {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string,unknown>;
  const keys = ['id','contributionId','reviewer','evidenceClass','state','rationale','recordedAt'];
  return Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k)) &&
    typeof v.id === 'string' && UUID.test(v.id) && typeof v.contributionId === 'string' && contributionIds.includes(v.contributionId) &&
    bounded(v.reviewer,80) && EVIDENCE_CLASSES.some(x=>x===v.evidenceClass) && REVIEW_STATES.some(x=>x===v.state) &&
    bounded(v.rationale,500) && typeof v.recordedAt === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.recordedAt) &&
    Number.isFinite(Date.parse(v.recordedAt)) && new Date(v.recordedAt).toISOString()===v.recordedAt;
}
export function makeWitnessReview(contributionId: string, reviewer: string, evidenceClass: EvidenceClass, state: ReviewState, rationale: string): WitnessReview {
  const review = {id:crypto.randomUUID(),contributionId,reviewer:reviewer.trim(),evidenceClass,state,rationale:rationale.trim(),recordedAt:new Date().toISOString()};
  if (!validWitnessReview(review,[contributionId])) throw new Error('Provide a reviewer label, classification, review state and short rationale.');
  return review;
}
