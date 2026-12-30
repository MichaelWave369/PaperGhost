import { describe, expect, it } from 'vitest';
import { BLOOM_MAX_BYTES, bloomMarkdown, createBloomPacket, inspectBloomSource, parseBloomPacket, validateBloomPacket } from './bloom';
import { sha256 } from './backup';
import { exactTextAnchor } from './anchors';
import type { PersonalNote, Publication } from '../types';

async function fixture() {
  const source = new Blob(['A public fixture. Excerpt for consent. Unselected text.']);
  const publication: Publication = {id:'local-publication-id',fileName:'PRIVATE_FILENAME.txt',title:'PRIVATE_TITLE',format:'text',size:source.size,hash:await sha256(source),page:1,skin:'book',importedAt:'2026-12-30',updatedAt:'2026-12-30'};
  const notes: PersonalNote[] = [
    {id:'local-note-1',publicationId:publication.id,createdAt:'2026-12-30',text:'Chosen observation',anchor:exactTextAnchor(await source.text(),'Excerpt for consent',publication.hash)},
    {id:'local-note-2',publicationId:publication.id,createdAt:'2026-12-30',text:'PRIVATE_UNSELECTED_NOTE',anchor:exactTextAnchor(await source.text(),'Unselected text',publication.hash)},
  ];
  const packet = await createBloomPacket(publication,source,notes,['local-note-1'],'Reader A',false);
  return {source,publication,notes,packet};
}
describe('R13 selected Bloom exchange',()=>{
  it('exports only selected notes and source range, no local identifiers, titles or source excerpt by default',async()=>{
    const {packet}=await fixture();
    const raw=JSON.stringify(packet);
    expect(parseBloomPacket(raw)).toEqual(packet);
    expect(packet.contributions).toHaveLength(1);
    expect(packet.contributions[0].anchor.kind).toBe('text-location');
    for(const secret of ['PRIVATE','local-publication','local-note','Excerpt for consent','Unselected text','A public fixture']) expect(raw).not.toContain(secret);
    expect(bloomMarkdown(packet)).not.toContain('Excerpt for consent');
  });
  it('includes the exact selected quote only with affirmative consent, not surrounding source', async()=>{
    const {source,publication,notes}=await fixture();
    const packet=await createBloomPacket(publication,source,notes,['local-note-1'],'Reader',true);
    expect(packet.contributions[0].anchor).toEqual(notes[0].anchor);
    expect(JSON.stringify(packet)).not.toContain('Unselected text');
  });
  it('rejects ambiguous IDs, unknown ID, wrong publication, missing anchor, excess note length and altered source',async()=>{
    const {source,publication,notes}=await fixture();
    for (const [candidate,ids] of [[notes,[]],[notes,['local-note-1','local-note-1']],[notes,['missing']],[[...notes,notes[0]],['local-note-1']],[[{...notes[0],publicationId:'wrong'}],['local-note-1']],[[{...notes[0],anchor:undefined}],['local-note-1']],[[{...notes[0],text:'x'.repeat(2001)}],['local-note-1']]] as [PersonalNote[],string[]][]) {
      await expect(createBloomPacket(publication,source,candidate,ids,'Reader',false)).rejects.toThrow();
    }
    await expect(createBloomPacket(publication,new Blob(['changed']),notes,['local-note-1'],'Reader',false)).rejects.toThrow('integrity');
  });
  it('rejects extra fields, unsupported schema, duplicate IDs, wrong source anchor, excessive packet, invalid timestamp and synthetic authority',async()=>{
    const {packet}=await fixture(); const c=packet.contributions[0];
    for (const bad of [{...packet,authority:'trusted'},{...packet,schema:'v2'},{...packet,createdAt:'not-a-date'},{...packet,rights:'publish'}, {...packet,contributions:[c,c]},{...packet,contributions:[{...c,id:packet.id}]},{...packet,contributions:[{...c,anchor:{...c.anchor,sourceSha256:'b'.repeat(64)}}]}, {...packet,contributions:[{...c,text:'x'.repeat(2001)}]},{...packet,contributions:[{...c,anchor:{...c.anchor,execute:true}}]}]) {
      expect(validateBloomPacket(bad)).toBe(false);
      expect(()=>parseBloomPacket(JSON.stringify(bad))).toThrow();
    }
    expect(()=>parseBloomPacket(' '.repeat(BLOOM_MAX_BYTES+1))).toThrow('size');
    expect(()=>parseBloomPacket('{')).toThrow();
  });
  it('separates source match from claim and author verification; detects bad text location',async()=>{
    const {packet,publication,source}=await fixture();
    expect(await inspectBloomSource(packet,publication,source)).toContain('claims and authorship remain unverified');
    expect(await inspectBloomSource(packet,{...publication,hash:'b'.repeat(64)},source)).toContain('Different source');
    expect(await inspectBloomSource(packet,publication,new Blob(['wrong']))).toContain('integrity mismatch');
    const bad={...packet,contributions:[{...packet.contributions[0],anchor:{kind:'text-location' as const,sourceSha256:packet.source.sha256,start:100,end:101}}]};
    expect(await inspectBloomSource(bad,publication,source)).toContain('do not');
  });
  it('renders malicious Markdown as literal note text in the exchange document',async()=>{
    const {packet}=await fixture();
    const note='[track](https://example.test)\n<script>x</script>\n# Fake heading';
    const md=bloomMarkdown({...packet,contributions:[{...packet.contributions[0],text:note}]});
    expect(md).toContain('    [track](https://example.test)\n    <script>x</script>\n    # Fake heading');
    expect(md).not.toContain('\n# Fake heading');
  });
});
