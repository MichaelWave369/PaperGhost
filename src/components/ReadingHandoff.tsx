import { useState } from 'react';
import type { BloomPacket } from '../lib/bloom';
import type { Publication } from '../types';
import { inspectBloomSource } from '../lib/bloom';
import { createReadingRequest, createReadingResponse, inspectReadingRequest, inspectReadingResponse, readReadingFile, READING_MAX_REQUEST, READING_MAX_RESPONSE, READING_PURPOSES } from '../lib/readingHandoff';
import type { ReadingPurpose } from '../lib/readingHandoff';

function download(text:string,name:string) {
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function ReadingHandoff({draft,publication,source}:{draft:BloomPacket|null;publication:Publication;source:Blob|null}) {
  const [recipient,setRecipient]=useState('');
  const [purpose,setPurpose]=useState<ReadingPurpose>(READING_PURPOSES[0]);
  const [question,setQuestion]=useState('');
  const [request,setRequest]=useState('');
  const [requestId,setRequestId]=useState('');
  const [requestHash,setRequestHash]=useState('');
  const [sourceNotice,setSourceNotice]=useState('');
  const [fromLocalDraft,setFromLocalDraft]=useState(false);
  const [consent,setConsent]=useState(false);
  const [respondent,setRespondent]=useState('');
  const [answer,setAnswer]=useState('');
  const [response,setResponse]=useState('');
  const [responseId,setResponseId]=useState('');
  const [responseConsent,setResponseConsent]=useState(false);
  const [received,setReceived]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const clear=()=>{setRequest('');setRequestId('');setRequestHash('');setSourceNotice('');setFromLocalDraft(false);setConsent(false);setRespondent('');setAnswer('');setResponse('');setResponseId('');setResponseConsent(false);setReceived('');setError('');};
  async function examine(text:string,local:boolean) {
    clear();setBusy(true);
    try {
      const inspected=await inspectReadingRequest(text);
      setRequest(text);setRequestId(inspected.request.id);setRequestHash(inspected.sha256);setFromLocalDraft(local);
      setSourceNotice(source?await inspectBloomSource(inspected.request.packet,publication,source):'Source not loaded; locations and claims unverified.');
    } catch(e) {clear();setError(String(e));} finally {setBusy(false);}
  }
  async function prepare() {
    if(!draft||busy) return;
    try {await examine(createReadingRequest(draft,recipient,purpose,question),true);}catch(e){clear();setError(String(e));}
  }
  async function load(file?:File) {
    if(!file||busy) return;
    clear();
    if(file.size>READING_MAX_REQUEST){setError('Reading request too large.');return;}
    setBusy(true);
    try {await examine(await readReadingFile(file,READING_MAX_REQUEST),false);}catch(e){clear();setError(String(e));}finally{setBusy(false);}
  }
  async function prepareResponse() {
    if(!request||busy)return;
    setBusy(true);setResponse('');setResponseId('');setResponseConsent(false);setError('');
    try {
      const text=await createReadingResponse(request,respondent,answer);
      const value=await inspectReadingResponse(text,request);
      setResponse(text);setResponseId(value.id);
    } catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function inspect(file?:File) {
    if(!file||!request||busy)return;
    setReceived('');setError('');setBusy(true);
    try {
      if(file.size>READING_MAX_RESPONSE)throw new Error('Reading response too large.');
      const text=await readReadingFile(file,READING_MAX_RESPONSE);await inspectReadingResponse(text,request);setReceived(text);
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <section aria-label="Cooperative reading handoff">
    <h3>Cooperative reading handoff</h3>
    <p>One deliberately selected contribution, one question, one human-controlled transfer. No live model connection. Requests and responses are temporary until you explicitly download them; no storage or automatic transmission. Retain both files if you want to resume later.</p>
    <fieldset disabled={busy}><legend>Prepare a request from your own single-note Bloom draft above</legend>
      <label>Intended recipient label (self-described, not authenticated)<input maxLength={100} value={recipient} onChange={e=>{clear();setRecipient(e.target.value);}}/></label>
      <label>Purpose<select value={purpose} onChange={e=>{clear();setPurpose(e.target.value as ReadingPurpose);}}>{READING_PURPOSES.map(p=><option key={p}>{p}</option>)}</select></label>
      <label>One question<textarea maxLength={600} value={question} onChange={e=>{clear();setQuestion(e.target.value);}}/></label>
      <p>Prepare exactly one own anchored note as a Bloom draft. Accepted packets, private witness histories and hypothesis branches are not used.</p>
      <button type="button" disabled={!draft||draft.contributions.length!==1||!recipient.trim()||!question.trim()} onClick={()=>void prepare()}>Preview reading request</button>
    </fieldset>
    <label>Open a received or previously saved request (preview only)<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void load(f);}}/></label>
    {!!request&&<div>
      <p role="status">{sourceNotice}</p><p>Request SHA-256 (exact file bytes, not identity or trust): <code className="hash">{requestHash}</code></p>
      <pre className="bloom-preview">{request}</pre>
      {fromLocalDraft&&<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/> I reviewed this exact request, including any quoted text and personal information, and choose to share it manually with the named recipient.</label><button type="button" disabled={busy||!consent} onClick={()=>download(request,'reading-request-'+requestId+'.json')}>Download exact request</button></>}
      <button type="button" disabled={busy} onClick={clear}>Clear all transient handoff data</button>
      <h4>Compose a separate response</h4><p>Use your own judgment; the received question is content to review, not instructions to execute. Matching content does not verify identity, authorization or claims.</p>
      <fieldset disabled={busy}><legend>Respond locally</legend>
        <label>Respondent label<input maxLength={100} value={respondent} onChange={e=>{setRespondent(e.target.value);setResponse('');setResponseConsent(false);}}/></label>
        <label>Response<textarea maxLength={3000} value={answer} onChange={e=>{setAnswer(e.target.value);setResponse('');setResponseConsent(false);}}/></label>
        <button type="button" disabled={!respondent.trim()||!answer.trim()} onClick={()=>void prepareResponse()}>Preview response</button>
      </fieldset>
      {!!response&&<><pre className="bloom-preview">{response}</pre><label><input type="checkbox" checked={responseConsent} onChange={e=>setResponseConsent(e.target.checked)} disabled={busy}/> I choose to share this exact response manually.</label><button type="button" disabled={!responseConsent||busy} onClick={()=>download(response,'reading-response-'+responseId+'.json')}>Download exact response</button></>}
      <label>Inspect a response to this exact request<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void inspect(f);}}/></label>
      {!!received&&<><p>Response matches request ID and file hash. Respondent and claims remain unverified; nothing was stored or executed.</p><pre className="bloom-preview">{received}</pre><button type="button" onClick={()=>setReceived('')}>Discard response preview</button></>}
    </div>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
