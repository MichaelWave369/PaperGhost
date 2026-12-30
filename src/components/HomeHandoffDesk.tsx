import {useState} from 'react';
import {prepareHomeHandoff,inspectHomeHandoff} from '../lib/homeBridge';
import type {HomeHandoff} from '../lib/homeBridge';

export function HomeHandoffDesk() {
  const [preview,setPreview]=useState<HomeHandoff|null>(null);
  const [output,setOutput]=useState('');
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  function clear(){setPreview(null);setOutput('');setConsent(false);setError('');}
  async function load(file:File|undefined,existing:boolean) {
    if(!file||busy)return;
    clear();setBusy(true);
    try {
      if(existing)setPreview(await inspectHomeHandoff(file));
      else {
        const text=await prepareHomeHandoff(file);
        setPreview(await inspectHomeHandoff(new Blob([text])));
        setOutput(text);
      }
    } catch(e){clear();setError(String(e));}finally{setBusy(false);}
  }
  function download(){
    if(!consent||!output||busy)return;
    const url=URL.createObjectURL(new Blob([output],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='paperghost-home-review.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  return <section aria-label="Infinite Home manual handoff">
    <h3>Home handoff desk</h3>
    <p>Prepare one already-exported Bloom Packet, cooperative reading request or editable Pressroom draft for manual review. This is an interoperability candidate, not a connected service. No Home, Council, memory or provider is contacted. Private notes, whole backups, witness histories, reading responses and branches are not accepted. Review the selected text for personal information and sharing rights.</p>
    <label>Choose one portable PaperGhost JSON file<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void load(f,false);}}/></label>
    <label>Inspect an existing Home review envelope (no import)<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void load(f,true);}}/></label>
    {preview&&<div>
      <p>Proposed destination: {preview.destination}. Manual review only. Authority: none. Matching bytes do not authenticate a sender, establish permission or verify claims.</p>
      <p>Payload: {preview.payload.schema} · {preview.payload.bytes} bytes · SHA-256 <code className="hash">{preview.payload.sha256}</code></p>
      <pre className="bloom-preview">{preview.payload.text}</pre>
      {output&&<><details><summary>Exact envelope output</summary><pre className="bloom-preview">{output}</pre></details>
      <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/> I reviewed this exact payload and choose to save a manual review copy. I will decide separately whether and with whom to share it.</label>
      <button type="button" disabled={!consent||busy} onClick={download}>Download Home review envelope</button></>}
      <button type="button" disabled={busy} onClick={clear}>Discard preview</button>
    </div>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
