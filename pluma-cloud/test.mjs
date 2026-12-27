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
  assert.equal((await req({mode: 'Fusão'})).status, 503);
  assert.deepEqual(await (await req({keys: {Groq: 'injected'}})).json(), {answer: 'oi', source: 'Groq'});
});
test('Rules preserve other matches and work with a renamed database variable', () => {
  const file = fs.readFileSync('plums.rules', 'utf8');
  const original =
    'service cloud.firestore {\n match /databases/{db}/documents {\n match /posts/{post} {allow read: if false;}\n}\n}';
  const merged = merge(original, file);
  assert.equal(merge(merged, file), merged);
  assert.ok(merged.includes('$(db)') && merged.includes('match /posts/'));
  assert.throws(() => merge('unknown', file));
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

test('Mistral diagnostics never include provider error details or API credentials',async()=>{
  for (const [reason,status,code] of [['401',502,'provider_access'],['403',502,'provider_access'],['422',502,'provider_model'],['Tempo esgotado.',502,'provider_timeout'],['Resposta vazia.',502,'provider_empty'],['429',429,null]]){
    const send=handler(async()=> 'uid',async()=>{throw Error('Mistral · '+reason+' · secret')});
    const res=await send(new Request('https://test/chat',{method:'POST',headers:{Authorization:'Bearer good','Content-Type':'application/json'},body:JSON.stringify({mode:'Mistral',question:'Oi'})}),{...env,MISTRAL_API_KEY:'mock'});
    assert.equal(res.status,status);
    assert.equal(await res.text(),code?JSON.stringify({code}):'');
  }
});
