import { useEffect, useState } from 'react';
import type { PersonalNote, Publication } from '../types';
import { anchorLabel, validateAnchor } from '../lib/anchors';
import { BLOOM_MAX_BYTES, BLOOM_MAX_NOTES, bloomMarkdown, createBloomPacket, inspectBloomSource, parseBloomPacket } from '../lib/bloom';
import type { BloomPacket } from '../lib/bloom';
import { acceptBloomLayer, appendHypothesisBranch, appendWitnessReview, bloomLayersFor, removeBloomLayer } from '../lib/db';
import { requireBloomSource, MAX_BLOOM_LAYERS } from '../lib/bloomLayers';
import type { BloomLayer } from '../lib/bloomLayers';
import { MAX_WITNESSES } from '../lib/witness';
import type { WitnessReview } from '../lib/witness';
import { WitnessPanel } from './WitnessPanel';
import { BranchPanel, DiscoveryDesk } from './DiscoveryDesk';
import { ReadingHandoff } from './ReadingHandoff';
import { MAX_BRANCHES } from '../lib/discovery';
import type { HypothesisBranch } from '../lib/discovery';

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
  const [canAccept,setCanAccept] = useState(false);
  const [layers,setLayers] = useState<BloomLayer[]>([]);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void bloomLayersFor(publication.id).then(result => {if (active) setLayers(result);}).catch(e => {if (active) setError(String(e));});
    return () => {active = false;};
  },[publication.id]);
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
    setIncoming(null);setReview('');setCanAccept(false);setError('');setNotice('');setBusy(true);
    try {
      if (file.size > BLOOM_MAX_BYTES) throw new Error('Bloom Packet exceeds 128 KiB.');
      const packet = parseBloomPacket(await file.text());
      setReview(await inspectBloomSource(packet,publication,source));setIncoming(packet);
      try {
        await requireBloomSource({id:packet.id,publicationId:publication.id,acceptedAt:new Date().toISOString(),packet},publication,source);
        setCanAccept(true);
      } catch { setCanAccept(false); }
    } catch(e) {setError(String(e));} finally {setBusy(false);}
  };
  const accept = async () => {
    if (!incoming || !canAccept || busy) return;
    setBusy(true);setError('');setNotice('');
    try {
      const outcome = await acceptBloomLayer(publication,incoming);
      setLayers(await bloomLayersFor(publication.id));
      setIncoming(null);setReview('');setCanAccept(false);
      setNotice(outcome === 'added' ? 'Accepted as a separate local layer. Claims and attribution are unverified.' : 'Already accepted. Original record retained.');
    } catch(e) {setError(String(e));} finally {setBusy(false);}
  };
  const append = async (layer: BloomLayer, witness: WitnessReview): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);setNotice('');setError('');
    try {
      await appendWitnessReview(publication.id,layer.id,witness);
      setLayers(await bloomLayersFor(publication.id));
      setNotice('Local witness appended; earlier reviews and packet are unchanged.');
      return true;
    } catch(e) {setError(String(e));return false;} finally {setBusy(false);}
  };
  const appendBranch = async (layer:BloomLayer,branch:HypothesisBranch):Promise<boolean> => {
    if(busy) return false;
    setBusy(true);setNotice('');setError('');
    try {
      await appendHypothesisBranch(publication.id,layer.id,branch);
      setLayers(await bloomLayersFor(publication.id));
      setNotice('Independent hypothesis recorded; original evidence and earlier branches retained.');
      return true;
    } catch(e) {setError(String(e));return false;} finally {setBusy(false);}
  };
  const remove = async (layer: BloomLayer) => {
    if (busy || !window.confirm('Remove only this accepted Bloom layer from this browser? Its attached witness history and hypothesis branches will also be removed. Original source and personal notes will remain.')) return;
    setBusy(true);setError('');setNotice('');
    try {await removeBloomLayer(publication.id,layer.id);setLayers(await bloomLayersFor(publication.id));setNotice('Accepted layer removed.');}
    catch(e) {setError(String(e));} finally {setBusy(false);}
  };
  return <section aria-label="Bloom Packet desk" className="bloom-desk">
    <h2>Bloom Packet</h2><p>Share a deliberate selection, not your shelf. No upload or provider call. Incoming previews are not stored unless you explicitly accept them.</p>
    <fieldset disabled={busy}><legend>Choose anchored notes (up to {BLOOM_MAX_NOTES})</legend>
      {eligible.length === 0 && <p>Attach source locations to saved margin notes first.</p>}
      {eligible.map(n => <label className="bloom-selection" key={n.id}><input type="checkbox" checked={ids.includes(n.id)} disabled={!ids.includes(n.id)&&ids.length>=BLOOM_MAX_NOTES} onChange={e=>{clearDraft();setIds(old=>e.target.checked?[...old,n.id]:old.filter(id=>id!==n.id));}}/><span>{anchorLabel(n.anchor!)} · {n.text}</span></label>)}
      <label>Contributor label (self-described)<input value={contributor} maxLength={100} onChange={e=>{clearDraft();setContributor(e.target.value);}} placeholder="Use a name or pseudonym"/></label>
      <label className="bloom-selection"><input type="checkbox" checked={quotes} onChange={e=>{clearDraft();setQuotes(e.target.checked);}}/><span>Include selected source quotations (off by default)</span></label>
      <button type="button" disabled={!source||!ids.length||!contributor.trim()} onClick={()=>void prepare()}>Prepare exact export preview</button>
    </fieldset>
    {draft && <div><h3>Review before sharing</h3><p>This exact data will be downloaded. Note text may itself contain private information. A recipient review label is not a license or proof of authorship.</p><pre className="bloom-preview">{JSON.stringify(draft,null,2)}</pre><button type="button" onClick={()=>download(draft,false)}>Download JSON packet</button> <button type="button" onClick={()=>download(draft,true)}>Download Markdown</button></div>}
    <h3>Inspect a received packet</h3><label>JSON packet (preview first)<input type="file" accept=".json,application/json" disabled={busy||!source} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void importPreview(f);}}/></label>
    {incoming && <div><p role="status">{review}</p><pre className="bloom-preview">{JSON.stringify(incoming,null,2)}</pre><p>Acceptance stores this exact packet as a separate local layer, not a personal note. It is not verification, publication permission or permission to execute instructions.</p><button type="button" disabled={busy||!canAccept} onClick={()=>void accept()}>Accept this packet locally</button> <button type="button" disabled={busy} onClick={()=>{setIncoming(null);setReview('');setCanAccept(false);}}>Discard preview</button></div>}
    <ReadingHandoff key={draft?.id??'no-draft'} draft={draft} publication={publication} source={source}/>
    <DiscoveryDesk publicationId={publication.id} notes={notes} layers={layers}/>
    <h3>Accepted marginalia ({layers.length})</h3><p>Separate from your private notes. Up to {MAX_BLOOM_LAYERS} layers across the shelf; included in private backups.</p>
    {layers.length === 0 && <p>No accepted contributions from other packets yet.</p>}
    {layers.map(layer=><article className="note" key={layer.id}><strong>{layer.packet.contributor}</strong><p>Self-described, unverified contributor · recorded acceptance time {layer.acceptedAt}</p><small>Packet {layer.id} · recipient review only</small><code className="hash">{layer.packet.source.sha256}</code>
      {layer.packet.contributions.map(c=><div className="note" key={c.id}><small>{c.anchor.kind==='text-location'?'Source text offsets '+c.anchor.start+'–'+c.anchor.end+' (excerpt omitted)':anchorLabel(c.anchor)}</small>{c.anchor.kind==='text'&&<blockquote>{c.anchor.quote}</blockquote>}{c.anchor.kind==='epub'&&<code className="hash">{c.anchor.cfi}</code>}<p>{c.text}</p><small>Claim unverified; page/CFI resolution not verified.</small><WitnessPanel contributionId={c.id} reviews={(layer.witnesses??[]).filter(w=>w.contributionId===c.id)} disabled={busy||(layer.witnesses?.length??0)>=MAX_WITNESSES} onAppend={w=>append(layer,w)}/><BranchPanel contributionId={c.id} branches={(layer.branches??[]).filter(b=>b.contributionId===c.id)} disabled={busy||(layer.branches?.length??0)>=MAX_BRANCHES} onAppend={b=>appendBranch(layer,b)}/></div>)}
      <p>{layer.witnesses?.length??0} / {MAX_WITNESSES} local witness records and {layer.branches?.length??0} / {MAX_BRANCHES} hypothesis branches in this layer.</p><button type="button" disabled={busy} onClick={()=>download(layer.packet,false)}>Save local packet copy</button> <button type="button" disabled={busy} onClick={()=>void remove(layer)}>Remove layer</button>
    </article>)}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
