import test from 'node:test';
import assert from 'node:assert/strict';
import {handler} from './handler.mjs';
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
      body: JSON.stringify({mode: 'Groq', question: 'oi', ...fields}),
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
  assert.equal((await req({question: 'a'.repeat(55000)})).status, 413);
  assert.equal((await req({past: [{question: 'a', answer: 'a'.repeat(3201)}]})).status, 400);
  assert.equal((await req({mode: 'Fusão'})).status, 400);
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
test('Kado is accepted and receives only Cloudflare-side configuration', async () => {
  const kadoEnv = {
    ...env,
    KADO_API_KEY: 'kado-server-key',
    KADO_API_URL: 'https://api.kado.example/v1/chat/completions',
    KADO_MODEL: 'kado-main',
  };
  const kado = handler(
    async () => 'uid',
    async (config, question, past, signal, runtime) => {
      assert.equal(config.keys.Kado, 'kado-server-key');
      assert.equal(runtime.KADO_MODEL, 'kado-main');
      assert.equal(runtime.KADO_API_URL, kadoEnv.KADO_API_URL);
      assert.match(runtime.KADO_SAFETY_IDENTIFIER, /^usr_[a-f0-9]{32}$/);
      return {answer: question, source: 'Kado'};
    }
  );
  const response = await kado(new Request('https://test/chat', {
    method: 'POST',
    headers: {Authorization: 'Bearer good', 'Content-Type': 'application/json'},
    body: JSON.stringify({mode: 'Kado', question: 'oi'}),
  }), kadoEnv);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {answer: 'oi', source: 'Kado'});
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
