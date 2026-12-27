import assert from 'node:assert/strict';
import {postLinks, linkMetadata, segments} from '../src/services/postLinks.ts';

const id='A0bCD_ef-12';
for(const url of [
  'https://youtu.be/'+id+'?t=3', 'youtube.com/watch?v='+id,
  'https://m.youtube.com/watch?feature=shared&v='+id+'&t=1',
  'youtube.com/shorts/'+id+'?si=zz','https://youtube.com/live/'+id,
  'www.youtube-nocookie.com/embed/'+id,'music.youtube.com/watch?v='+id
]) assert.deepEqual(postLinks(url),[{kind:'youtube',id,url:'https://www.youtube.com/watch?v='+id}]);
const doi='10.1016/S1234-5678(09)11111-4';
for(const prefix of ['doi:','DOI: ','https://dx.doi.org/','doi.org/','https://doi.org/','']){
  assert.equal(postLinks('Veja ('+prefix+doi+').')[0]?.id,doi);
}
for(const bad of ['example.org/watch?v='+id,'https://youtube.com.evil.org/watch?v='+id,
  'https://evil.org/https://youtu.be/'+id,'https://youtube.com@evil.org/v/'+id,
  'youtu.be/123','youtube.com/watch?v='+id+'0','10.1/a','10.1000/../q','10.1000/%0a',
  'https://doi.org.example.org/10.1000/demo','file:///10.1234/x'])assert.deepEqual(postLinks(bad),[]);
const links=postLinks('youtu.be/'+id+' https://doi.org/'+doi+' doi:'+doi);
assert.equal(links.length,2);
assert.equal(postLinks('10.1111/a 10.1111/b 10.1111/c 10.1111/d').length,3);
let calls=[];
globalThis.fetch=async url=>{
  calls.push(url);
  if(url.includes('crossref'))return {ok:true,json:async()=>({message:{title:['<i>Atlas</i>'],author:[{given:'Ana',family:'Luz'}],published:{'date-parts':[[2024]]}}})};
  return {ok:true,json:async()=>({title:'A &amp; B',author_name:'Canal'})};
};
assert.equal((await linkMetadata(links[0])).title,'A & B');
assert.equal((await linkMetadata(links[1])).title,'Atlas');
assert.equal((await linkMetadata(links[1])).byline,'Ana Luz');
assert.equal((await linkMetadata(links[1])).publication,'2024');
assert.equal(calls.length,2);
globalThis.fetch=async url=>url.includes('crossref')?{ok:false}:{ok:true,json:async()=>({data:{attributes:{titles:[{title:'DataCite'}]}}})};
assert.equal((await linkMetadata(postLinks('10.1111/demo')[0])).title,'DataCite');
globalThis.fetch=async()=>{throw new Error('offline');};
assert.deepEqual(await linkMetadata(postLinks('10.1111/offline')[0]),{});
console.log('Post link parsing, validation, metadata, cache and network fallback passed.');

const body='@pessoa_1, https://youtu.be/'+id+' doi: '+doi+'. Exemplo.com.br, https://site.example/a?x=1&y=2!';
const parts=segments(body);
assert.equal(parts.map(x=>x.text).join(''),body);
assert.deepEqual(parts.filter(x=>x.handle).map(x=>x.handle),['pessoa_1']);
assert.deepEqual(parts.filter(x=>x.url).map(x=>x.url),['https://www.youtube.com/watch?v='+id,'https://doi.org/'+doi,'https://Exemplo.com.br','https://site.example/a?x=1&y=2']);
for(const bad of ['test@example.org','file:///secret','https://foo:pass@example.org/a','javascript:alert(1)','@aa','https://example..org/']){
 assert.equal(segments(bad).some(x=>x.url||x.handle),false);
}
