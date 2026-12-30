import test from 'node:test';
import assert from 'node:assert/strict';
import {handler} from './handler.mjs';
import {searchWeb} from './search.mjs';
import {merge} from './merge.mjs';
import fs from 'node:fs';
const allow = {limit: async () => ({success: true})};
const env = {PER_USER: allow, SHARED: allow, GROQ_API_KEY: 'server-key'};
const ask = handler(
  async (t) => (t === 'good' ? 'uid' : null),
  async ({keys}, question) => {
    assert.equal(keys.Groq, 'server-key');
    return {answer: question, source: 'Groq'};
  }
);
function req(fields = {}, key = 'good', config = env) {
  return ask(
    new Request('https://test/chat', {
      method: 'POST',
      headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'},
      body: JSON.stringify({mode: 'Fast', question: 'oi', ...fields}),
    }),
    config
  );
}
test('Reject invalid login, excessive usage, forged modes and oversized history', async () => {
  assert.equal((await req({}, 'invalid')).status, 401);
  assert.equal(
    (await req({}, 'good', {...env, PER_USER: {limit: async () => ({success: false})}})).status,
    429
  );
  assert.equal((await req({mode: 'toString'})).status, 400);
  assert.equal((await req({question: 'a'.repeat(55000)})).status, 400);
  assert.equal((await req({past: [{question: 'a', answer: 'a'.repeat(3201)}]})).status, 400);
  assert.equal((await req({mode: 'Fusão'})).status, 400);
  assert.equal((await req({mode: 'Kado'})).status, 400);
  assert.equal((await req({image:{mimeType:'image/svg+xml',data:'abc'}})).status,400);
  assert.equal((await req({mode:'Mistral'})).status,400);
  assert.deepEqual(await (await req({keys: {Groq: 'injected'}})).json(), {answer: 'oi', source: 'Groq'});
});
test('Fast, Medium and High quality presets are routed by the Worker', async()=>{
  const seen=[];
  const route=handler(async()=> 'uid',async(config,question)=>{seen.push(config.mode);return {answer:question,source:'Gemini'}});
  for(const mode of ['Fast','Medium','High']){
    const response=await route(new Request('https://test/chat',{method:'POST',headers:{Authorization:'Bearer good','Content-Type':'application/json'},body:JSON.stringify({mode,question:'oi'})}),{...env,GEMINI_API_KEY:'gemini-key',KADO_API_KEY:'kado-key'});
    assert.equal(response.status,200);
  }
  assert.deepEqual(seen,['Fast','Medium','High']);
});
test('Image generation endpoint requires login and validates the prompt', async () => {
  let generated = '';
  const imageRoute = handler(
    async () => 'uid',
    async () => ({answer:'ok',source:'Gemini'}),
    async (prompt,ai) => {
      assert.equal(typeof ai.run,'function');
      generated=prompt;
      return {mimeType:'image/png',data:'aGVsbG8='};
    }
  );
  const imageEnv={...env,AI:{run:async()=>({image:'aGVsbG8='})}};
  const response=await imageRoute(new Request('https://test/image',{
    method:'POST',
    headers:{Authorization:'Bearer good','Content-Type':'application/json'},
    body:JSON.stringify({prompt:'uma ilustração de flores'})
  }),imageEnv);
  assert.equal(response.status,200);
  assert.equal(generated,'uma ilustração de flores');
  assert.deepEqual(await response.json(),{mimeType:'image/png',data:'aGVsbG8='});
  const invalid=await imageRoute(new Request('https://test/image',{
    method:'POST',
    headers:{Authorization:'Bearer good','Content-Type':'application/json'},
    body:JSON.stringify({prompt:' '})
  }),imageEnv);
  assert.equal(invalid.status,400);
  assert.equal((await imageRoute(new Request('https://test/image',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),imageEnv)).status,401);

});


test('Explicit web research adds sourced context to the model prompt', async () => {
  let promptSeen='';
  const route=handler(
    async()=> 'uid',
    async (_config,question)=>{promptSeen=question;return {answer:'Resposta com fonte.',source:'Gemini'};},
    async()=>({mimeType:'image/png',data:'aGVsbG8='}),
    async (query)=>[{title:'Documentação',url:'https://example.org/docs',snippet:'Resumo da documentação'}]
  );
  const response=await route(new Request('https://test/chat',{
    method:'POST',
    headers:{Authorization:'Bearer good','Content-Type':'application/json'},
    body:JSON.stringify({mode:'Medium',question:'Pesquise as novidades de hoje'})
  }),{...env,GEMINI_API_KEY:'gemini-key'});
  assert.equal(response.status,200);
  assert.match(promptSeen,/Documentação/);
  assert.match(promptSeen,/https:\/\/example.org\/docs/);
});

test('Rules preserve other matches and work with a renamed database variable', () => {
  const file = fs.readFileSync(new URL('./plums.rules', import.meta.url), 'utf8');
  const original =
    'service cloud.firestore {\n match /databases/{db}/documents {\n match /posts/{post} {allow read: if false;}\n}\n}';
  const merged = merge(original, file);
  assert.equal(merge(merged, file), merged);
  assert.ok(merged.includes('$(db)') && merged.includes('match /posts/'));
  assert.ok(merged.includes('match /conversations/{conversationId}'));
  assert.ok(merged.includes('match /servers/{serverId}'));
  assert.ok(merged.includes('match /posts/{postId}/votes/{uid}'));
  assert.ok(merged.includes('match /posts/{postId}/interests/{uid}'));
  assert.ok(merged.includes('request.resource.data.parentId'));
  assert.ok(merged.includes('match /posts/{postId}/comments/{commentId}'));
  assert.ok(merged.includes('getAfter(/databases/'));

  assert.throws(() => merge('unknown', file));
  const setup = fs.readFileSync(new URL('./setup.sh', import.meta.url), 'utf8');
  assert.match(setup, /Atualizando a configuração do Kado/);
  assert.match(setup, /KADO_API_URL/);
});

import {checkCloud} from './check-cloud.mjs';
test('Cloudflare preflight distinguishes wrong domain, scope and invalid token without printing secrets', async()=>{
  const check=(...responses)=>checkCloud('a'.repeat(32),'private-test-value',async()=>{
    const [status,result]=responses.shift();
    return Response.json({success:status===200,result,errors:[{code:10000,message:'private-test-value'}]},{status});
  });
  assert.match(await check([200,{subdomain:'eliseeo'}]),/confirmada/);
  await assert.rejects(check([200,{subdomain:'different'}]),/different.workers.dev/);
  await assert.rejects(check([403],[403],[200,{status:'active'}]),/ativo/);
  assert.equal(await check([403],[200,[]]),'scripts-only');
  await assert.rejects(check([401],[401]),e=>e.message.includes('falhou')&&!e.message.includes('private-test-value'));
});

test('Search uses Tavily and normalizes web results', async () => {
  let request;
  const results=await searchWeb('novidade de tecnologia',{TAVILY_API_KEY:'tavily-secret'},async(url,options)=>{
    assert.equal(String(url),'https://api.tavily.com/search');
    request=JSON.parse(options.body);
    return Response.json({results:[{title:'Fonte oficial',url:'https://example.org/doc',content:'Resumo verificável'}]});
  });
  assert.equal(request.api_key,'tavily-secret');
  assert.equal(request.query,'novidade de tecnologia');
  assert.equal(results.length,1);
  assert.equal(results[0].title,'Fonte oficial');
  assert.equal(results[0].snippet,'Resumo verificável');
});
test('Search does not call external services when Tavily is not configured', async () => {
  let calls=0;
  const results=await searchWeb('consulta',{},async()=>{calls++;return Response.json({});});
  assert.deepEqual(results,[]);
  assert.equal(calls,0);
});

import {consult, generateImage} from '../mobile/src/services/plumaEngine.ts';
test('Cloudflare Vision receives the image data URI and returns the model response', async () => {
  let received;
  const ai = {run: async (model, input) => {
    received = {model, input};
    return {response: 'A imagem mostra uma paisagem.'};
  }};
  const result = await consult(
    {mode:'Fast',keys:{Gemini:'unused'}},
    'O que aparece na imagem?',
    [],
    new AbortController().signal,
    {},
    {mimeType:'image/png',data:'aGVsbG8='},
    ai
  );
  assert.equal(received.model,'@cf/meta/llama-3.2-11b-vision-instruct');
  assert.equal(received.input.image,'data:image/png;base64,aGVsbG8=');
  assert.match(received.input.prompt,/O que aparece na imagem/);
  assert.deepEqual(result,{answer:'A imagem mostra uma paisagem.',source:'Cloudflare Vision'});
});

test('FLUX image generation returns the base64 image from Workers AI', async () => {
  let received;
  const ai = {run: async (model, input) => {
    received = {model,input};
    return {image:'aGVsbG8='};
  }};
  const result = await generateImage('uma paisagem',ai,new AbortController().signal);
  assert.equal(received.model,'@cf/black-forest-labs/flux-1-schnell');
  assert.equal(received.input.steps,4);
  assert.deepEqual(result,{mimeType:'image/jpeg',data:'aGVsbG8='});
});

