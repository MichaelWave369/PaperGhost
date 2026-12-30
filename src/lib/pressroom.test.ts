import {describe,it,expect} from 'vitest';
import {preparePressroomDraft,parsePressroomDraft,pressroomJSON,pressroomMarkdown,pressroomPrintHTML, PRESSROOM_MAX_BYTES,PRESSROOM_MAX_SECTIONS} from './pressroom';
import type {PressroomKind} from './pressroom';
const input=()=>({kind:'Field guide' as PressroomKind,title:'Make a field journal',author:'Fixture reader',introduction:'Observe first, then record.',sections:[{heading:'One small step',body:'Write down a question.'}],nextStep:'Try one observation.'});
describe('R18 original Pressroom creation',()=>{
  it('makes a portable editable draft from only explicit fields, retains original bytes on reopen',()=>{
    const values={...input(),source:{secret:'not selected'},witnesses:['private'],fileName:'private.pdf'};
    const draft=preparePressroomDraft(values);
    expect(draft.sections).toEqual(values.sections);
    expect(pressroomJSON(draft)).not.toContain('not selected');
    expect(pressroomJSON(draft)).not.toContain('private.pdf');
    expect(parsePressroomDraft(pressroomJSON(draft))).toEqual(draft);
    expect(draft.rights).toBe('author-review-only');
    values.sections[0].body='modified form';
    expect(draft.sections[0].body).toBe('Write down a question.');
  });
  it('rejects unknown fields, missing content, extra sections and oversized input',()=>{
    const draft=preparePressroomDraft(input());
    expect(()=>parsePressroomDraft(JSON.stringify({...draft,source:'secret'}))).toThrow('Invalid');
    expect(()=>parsePressroomDraft('x'.repeat(PRESSROOM_MAX_BYTES+1))).toThrow('large');
    expect(()=>preparePressroomDraft({...input(),sections:[]})).toThrow();
    expect(()=>preparePressroomDraft({...input(),sections:Array.from({length:PRESSROOM_MAX_SECTIONS+1},()=>input().sections[0])})).toThrow();
    expect(()=>preparePressroomDraft({...input(),nextStep:''})).toThrow();
    expect(()=>preparePressroomDraft({...input(),title:'x'.repeat(121)})).toThrow();
  });
  it('escapes all author content in self-contained print HTML; no active source or network tags',()=>{
    const attack='<script>alert("x")</script>\n<img src="https://example.invalid/secret" onerror="bad()"> & <iframe>';
    const draft=preparePressroomDraft({...input(),kind:'Mini-zine',title:attack,author:'<svg onload=bad()>',introduction:attack,sections:[{heading:'</h2><script>',body:attack}],nextStep:attack});
    const html=pressroomPrintHTML(draft);
    expect(html).toContain('Mini-zine');expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp;');
    expect(html).not.toMatch(/<script|<img|<iframe|<svg|<link|<form|<a\s/i);
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('@media print');
  });
  it('keeps user Markdown literal even when it contains HTML or a remote image',()=>{
    const draft=preparePressroomDraft({...input(),introduction:'hello\n\n# injected heading\n![remote](https://example.invalid/a)\n<script>bad()</script>'});
    const md=pressroomMarkdown(draft);
    expect(md).toContain('\n    # injected heading\n    ![remote]');
    expect(md).toContain('\n    <script>');
    expect(md.split('\n').filter(line=>line.startsWith('# '))).toEqual(['# Field guide']);
    expect(()=>pressroomMarkdown({...draft,kind:'invalid' as PressroomKind})).toThrow('Invalid');
  });
});
