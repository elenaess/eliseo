export type PostLink = {kind:'youtube'|'doi';id:string;url:string};
export type Metadata = {title?:string; byline?:string; publication?:string};

// Parse only standalone citations and explicitly supported hosts. Never fetch pasted URLs.
const start = /(?:^|[\s(\[<"'“])((?:(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube\.com|(?:www\.)?youtu\.be|(?:www\.)?youtube-nocookie\.com|(?:dx\.|www\.)?doi\.org)\/|(?:doi:\s*)?10\.\d{4,9}\/)[^\s<>"“”]+)/gi;
function unquote(token:string) {
  let clean=token.replace(/[.,!?:;'\]}>]+$/g,'');
  while(clean.endsWith(')') && clean.split(')').length>clean.split('(').length) clean=clean.slice(0,-1);
  return clean;
}
function parse(token:string): PostLink | null {
  const raw=unquote(token).replace(/^https?:\/\//i,'');
  const yt=raw.match(/^(?:(?:www\.|m\.|music\.)?youtube\.com|(?:www\.)?youtube-nocookie\.com|(?:www\.)?youtu\.be)\/(.+)$/i);
  if(yt){
    const path=yt[1].split('#')[0];
    const id=/^(www\.)?youtu\.be\//i.test(raw)?path.split('?')[0]:
      /^watch\?/i.test(path)?path.match(/[?&]v=([^&]+)/)?.[1]:
      path.match(/^(?:embed|shorts|live|v)\/([^/?]+)\/?(?:\?|$)/i)?.[1];
    if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
    return {kind:'youtube',id,url:'https://www.youtube.com/watch?v='+id};
  }
  let doi=raw.replace(/^(?:(?:dx\.|www\.)?doi\.org\/|doi:\s*)/i,'').split(/[?#]/)[0];
  try{doi=unquote(decodeURIComponent(doi));}catch{return null;}
  if(!/^10\.\d{4,9}\/[-._;()/:A-Z0-9+]+$/i.test(doi)||doi.length>255||doi.split('/').some(s=>s==='.'||s==='..'))return null;
  return {kind:'doi',id:doi,url:'https://doi.org/'+doi};
}
export function postLinks(text:string):PostLink[]{
  const results:PostLink[]=[];
  start.lastIndex=0;
  let m:RegExpExecArray|null;
  while((m=start.exec(text))&&results.length<3){
    const item=parse(m[1]);
    if(item&&!results.some(r=>(item.kind==='youtube'?r.url===item.url:r.url.toLowerCase()===item.url.toLowerCase())))results.push(item);
  }
  return results;
}

const cache=new Map<string,{expires:number;value:Promise<Metadata>}>();
function clean(input:unknown):string {
  return typeof input==='string'?input.slice(0,600).replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim():'';
}
async function json(url:string):Promise<any>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6000);
  try{
    const result=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
    return result.ok?await result.json():null;
  } finally {clearTimeout(timer);}
}
async function resolveLink(link:PostLink):Promise<Metadata>{
  if(link.kind==='youtube'){
    const info=await json('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+link.id));
    return {title:clean(info?.title),byline:clean(info?.author_name)};
  }
  const key=link.id.split('/').map(encodeURIComponent).join('/');
  const work=(await json('https://api.crossref.org/works/'+key).catch(()=>null))?.message;
  const data=work?.title?.[0]?null:(await json('https://api.datacite.org/dois/'+key))?.data?.attributes;
  const authors=work?.author||data?.creators||[];
  const byline=Array.isArray(authors)?authors.slice(0,2).map((a:any)=>clean(a?.name||[a?.given,a?.family].filter(Boolean).join(' '))).filter(Boolean).join(', '):'';
  const year=work?.published?.['date-parts']?.[0]?.[0]||work?.issued?.['date-parts']?.[0]?.[0]||data?.publicationYear;
  return {title:clean(work?.title?.[0]||data?.titles?.[0]?.title),
    byline:byline+(byline&&authors.length>2?' et al.':''),
    publication:[clean(work?.['container-title']?.[0]||work?.publisher||data?.publisher),/^\d{4}$/.test(String(year))?year:''].filter(Boolean).join(' · ')};
}
export function linkMetadata(item:PostLink){
  const prev=cache.get(item.url);
  if(prev&&prev.expires>Date.now())return prev.value;
  if(cache.size>=80)cache.delete(cache.keys().next().value!);
  const value=resolveLink(item).catch(()=>({} as Metadata));
  const entry={value,expires:Date.now()+900000};
  cache.set(item.url,entry);
  void value.then(info=>{if(!info.title)entry.expires=Date.now()+30000;});
  return value;
}

export type Segment={text:string;url?:string;handle?:string};
export function segments(text:string):Segment[]{
 const parts:Segment[]=[];
 const token=/(?:^|[\s(\[<"'“])((?:doi:\s*)?10\.\d{4,9}\/[^\s<>"“”]+|@[a-z0-9_.]{3,33}(?![a-z0-9_.])|(?:https?:\/\/|(?:[a-z0-9-]+\.)+[a-z]{2,}(?=[:/?#\s),.!?;]|$))[^\s<>"“”]*)/gi;
 let at=0,m:RegExpExecArray|null;
 while((m=token.exec(text))){
  const raw=unquote(m[1]),i=m.index+m[0].length-m[1].length;
  let part:Segment;
  if(raw.startsWith('@')){
   if(raw.length<4||raw.length>33)continue;
   part={text:raw,handle:raw.slice(1).toLowerCase()};
  }else{
   const citation=parse(raw);
   let url=citation?.url;
   if(!url){
    if(/^(?:doi:\s*)?10\.\d+\//i.test(raw))continue;
    url=/^https?:\/\//i.test(raw)?raw:'https://'+raw;
    if(/[\\\x00-\x20\x7f]/.test(url))continue;
    try{
     const target=new URL(url);
     if(!/^https?:$/.test(target.protocol)||target.username||target.password||!target.hostname.includes('.')||target.hostname.split('.').some(label=>!label||label.startsWith('-')||label.endsWith('-')))continue;
    }catch{continue}
   }
   part={text:raw,url};
  }
  if(i>at)parts.push({text:text.slice(at,i)});
  parts.push(part);at=i+raw.length;
 }
 if(at<text.length)parts.push({text:text.slice(at)});
 return parts;
}
