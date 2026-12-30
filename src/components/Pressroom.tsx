import { useState } from 'react';
import { PRESSROOM_KINDS, PRESSROOM_MAX_BYTES, PRESSROOM_MAX_SECTIONS, parsePressroomDraft, preparePressroomDraft, pressroomJSON, pressroomMarkdown, pressroomPrintHTML } from '../lib/pressroom';
import type { PressroomDraft, PressroomKind, PressroomSection } from '../lib/pressroom';
import {readReadingFile} from '../lib/readingHandoff';

const blank=()=>({heading:'',body:''});
function saveFile(data:string,type:string,name:string) {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function Pressroom() {
  const [kind,setKind]=useState<PressroomKind>('Field guide');
  const [title,setTitle]=useState('');
  const [author,setAuthor]=useState('');
  const [introduction,setIntroduction]=useState('');
  const [sections,setSections]=useState<PressroomSection[]>([blank()]);
  const [nextStep,setNextStep]=useState('');
  const [draft,setDraft]=useState<PressroomDraft|null>(null);
  const [consent,setConsent]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [dirty,setDirty]=useState(false);
  function changed(){setDraft(null);setConsent(false);setError('');setDirty(true);}
  function edit(index:number,field:keyof PressroomSection,value:string){changed();setSections(old=>old.map((s,i)=>i===index?{...s,[field]:value}:s));}
  function prepare(){
    setDraft(null);setConsent(false);setError('');
    try {setDraft(preparePressroomDraft({kind,title,author,introduction,sections,nextStep}));}catch(e){setError(String(e));}
  }
  async function open(file?:File){
    if(!file||busy)return;
    if(dirty&&!window.confirm('Replace your current unsaved Pressroom text with this selected draft? Save a copy first if needed.'))return;
    setBusy(true);setError('');
    try {
      const data=parsePressroomDraft(await readReadingFile(file,PRESSROOM_MAX_BYTES));
      setKind(data.kind);setTitle(data.title);setAuthor(data.author);setIntroduction(data.introduction);setSections(data.sections);setNextStep(data.nextStep);setDraft(data);setConsent(false);setDirty(false);
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  function exportDraft(){
    if(!draft||busy)return;
    try {saveFile(pressroomJSON(draft),'application/json','PaperGhost-draft-'+draft.id+'.json');setDirty(false);}catch(e){setError(String(e));}
  }
  function release(format:'md'|'html'){
    if(!draft||!consent||busy)return;
    try {
      saveFile(format==='md'?pressroomMarkdown(draft):pressroomPrintHTML(draft),format==='md'?'text/markdown;charset=utf-8':'text/html;charset=utf-8','PaperGhost-'+draft.id+'.'+format);
    }catch(e){setError(String(e));}
  }
  return <section className="worksheet-workbench" aria-labelledby="pressroom-title">
    <p className="eyebrow">ORIGINAL WRITING · LOCAL FIRST</p><h3 id="pressroom-title">The Bloom Pressroom</h3>
    <p>Make your own practical field guide or mini-zine from a blank page. No copying from your shelf, model calls, automatic saving or publication. Download an editable private draft before leaving this page to keep your work.</p>
    <fieldset disabled={busy}><legend>Compose original material</legend>
      <label>Publication type<select value={kind} onChange={e=>{changed();setKind(e.target.value as PressroomKind);}}>{PRESSROOM_KINDS.map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Title<input maxLength={120} value={title} onChange={e=>{changed();setTitle(e.target.value);}}/></label>
      <label>Author label (self-described)<input maxLength={100} value={author} onChange={e=>{changed();setAuthor(e.target.value);}}/></label>
      <label>Introduction / what readers should know<textarea maxLength={1500} value={introduction} onChange={e=>{changed();setIntroduction(e.target.value);}}/></label>
      {sections.map((s,i)=><fieldset key={i}><legend>Section {i+1}</legend>
        <label>Heading<input maxLength={100} value={s.heading} onChange={e=>edit(i,'heading',e.target.value)}/></label>
        <label>Original text<textarea maxLength={2000} value={s.body} onChange={e=>edit(i,'body',e.target.value)}/></label>
        <button type="button" disabled={sections.length===1} onClick={()=>{if((s.heading||s.body)&&!window.confirm('Remove this section from your temporary draft?'))return;changed();setSections(old=>old.filter((_,j)=>j!==i));}}>Remove section {i+1}</button>
      </fieldset>)}
      <button type="button" disabled={sections.length>=PRESSROOM_MAX_SECTIONS} onClick={()=>{changed();setSections(old=>[...old,blank()]);}}>Add section (up to {PRESSROOM_MAX_SECTIONS})</button>
      <label>Try next / practical exercise<textarea maxLength={800} value={nextStep} onChange={e=>{changed();setNextStep(e.target.value);}}/></label>
      <button type="button" onClick={prepare}>Prepare publication preview</button>
    </fieldset>
    <label>Open your saved Pressroom JSON draft<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void open(f);}}/></label>
    {draft&&<article className="note pressroom-preview" aria-label="Publication preview">
      <p className="eyebrow">{draft.kind} · author review only</p><h2>{draft.title}</h2><p>By {draft.author} (self-described)</p><h3>Introduction</h3><p>{draft.introduction}</p>
      {draft.sections.map((s,i)=><section key={i}><h3>{s.heading}</h3><p>{s.body}</p></section>)}<h3>Try next</h3><p>{draft.nextStep}</p>
      <p>Private previews do not establish rights or factual accuracy. The printed page will use a simple black-on-white layout.</p>
      <button type="button" disabled={busy} onClick={exportDraft}>Download editable private JSON</button>
      <label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> I reviewed this material and choose to export it. I am responsible for rights, privacy and accuracy.</label>
      <button type="button" disabled={!consent||busy} onClick={()=>release('md')}>Download readable Markdown</button> <button type="button" disabled={!consent||busy} onClick={()=>release('html')}>Download printable page</button>
      <p>Open the downloaded HTML file locally and choose Print or Save as PDF. You may manually import the Markdown into GhostShelf. Nothing is published here.</p>
    </article>}
    {dirty&&<p>Current draft is not automatically saved.</p>}
    {error&&<p role="alert" className="message error">{error}</p>}
  </section>;
}
