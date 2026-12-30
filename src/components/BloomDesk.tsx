import { useState } from 'react';
import type { PersonalNote, Publication } from '../types';
import { anchorLabel, validateAnchor } from '../lib/anchors';
import { BLOOM_MAX_BYTES, BLOOM_MAX_NOTES, bloomMarkdown, createBloomPacket, inspectBloomSource, parseBloomPacket } from '../lib/bloom';
import type { BloomPacket } from '../lib/bloom';

function download(packet: BloomPacket, markdown: boolean) {
  const url = URL.createObjectURL(new Blob([markdown ? bloomMarkdown(packet) : JSON.stringify(packet)], {type:markdown?'text/markdown':'application/json'}));
  const link = document.createElement('a'); link.href = url;
  link.download = 'bloom-' + packet.id + (markdown ? '.md' : '.json');
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function BloomDesk({publication, source, notes}: {publication: Publication; source: Blob | null; notes: PersonalNote[]}) {
  const [ids,setIds] = useState<string[]>([]);
  const [contributor,setContributor] = useState('');
  const [quotes,setQuotes] = useState(false);
  const [draft,setDraft] = useState<BloomPacket | null>(null);
  const [incoming,setIncoming] = useState<BloomPacket | null>(null);
  const [review,setReview] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const eligible = notes.filter(n => validateAnchor(n.anchor,publication));
  const clearDraft = () => {setDraft(null);setError('');};
  const prepare = async () => {
    if (!source || busy) return;
    clearDraft();setBusy(true);
    try {setDraft(await createBloomPacket(publication,source,notes,ids,contributor,quotes));}
    catch(e) {setError(String(e));} finally {setBusy(false);}
  };
  const importPreview = async (file?: File) => {
    if (!file || busy || !source) return;
    setIncoming(null);setReview('');setError('');setBusy(true);
    try {
      if (file.size > BLOOM_MAX_BYTES) throw new Error('Bloom Packet exceeds 128 KiB.');
      const packet = parseBloomPacket(await file.text());
      setReview(await inspectBloomSource(packet,publication,source));setIncoming(packet);
    } catch(e) {setError(String(e));} finally {setBusy(false);}
  };
  return <section aria-label="Bloom Packet desk" className="bloom-desk">
    <h2>Bloom Packet</h2><p>Share a deliberate selection, not your shelf. No upload, provider call, or storage of incoming previews.</p>
    <fieldset disabled={busy}><legend>Choose anchored notes (up to {BLOOM_MAX_NOTES})</legend>
      {eligible.length === 0 && <p>Attach source locations to saved margin notes first.</p>}
      {eligible.map(n => <label className="bloom-selection" key={n.id}><input type="checkbox" checked={ids.includes(n.id)} disabled={!ids.includes(n.id)&&ids.length>=BLOOM_MAX_NOTES} onChange={e=>{clearDraft();setIds(old=>e.target.checked?[...old,n.id]:old.filter(id=>id!==n.id));}}/><span>{anchorLabel(n.anchor!)} · {n.text}</span></label>)}
      <label>Contributor label (self-described)<input value={contributor} maxLength={100} onChange={e=>{clearDraft();setContributor(e.target.value);}} placeholder="Use a name or pseudonym"/></label>
      <label className="bloom-selection"><input type="checkbox" checked={quotes} onChange={e=>{clearDraft();setQuotes(e.target.checked);}}/><span>Include selected source quotations (off by default)</span></label>
      <button type="button" disabled={!source||!ids.length||!contributor.trim()} onClick={()=>void prepare()}>Prepare exact export preview</button>
    </fieldset>
    {draft && <div><h3>Review before sharing</h3><p>This exact data will be downloaded. Note text may itself contain private information. A recipient review label is not a license or proof of authorship.</p><pre className="bloom-preview">{JSON.stringify(draft,null,2)}</pre><button type="button" onClick={()=>download(draft,false)}>Download JSON packet</button> <button type="button" onClick={()=>download(draft,true)}>Download Markdown</button></div>}
    <h3>Inspect a received packet</h3><label>JSON packet (preview only)<input type="file" accept=".json,application/json" disabled={busy||!source} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void importPreview(f);}}/></label>
    {incoming && <div><p role="status">{review}</p><pre className="bloom-preview">{JSON.stringify(incoming,null,2)}</pre><button type="button" onClick={()=>{setIncoming(null);setReview('');}}>Discard preview</button></div>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
