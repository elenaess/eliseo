// node recovery-tests/pluma.test.cjs
const assert = require('node:assert/strict');
const test = require('node:test');
const ts = require('typescript');
const path = require('node:path');
const fs = require('node:fs');
const source = fs.readFileSync(path.join(__dirname, '../src/services/plumaEngine.ts'), 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;
const keys = {Groq: 'mock-groq', Gemini: 'mock-gemini', Mistral: 'mock-mistral'};
function setup(answers) {
  const calls = [],
    service = {};
  const fetch = async (url, options) => {
    calls.push({url, ...options});
    const text = answers.shift();
    if (!text) return {ok: false};
    return {
      ok: true,
      json: async () =>
        url.includes('google')
          ? {candidates: [{content: {parts: [{text}]}}]}
          : {choices: [{message: {content: text}}]},
    };
  };
  new Function('require', 'exports', 'fetch', code)(
    (name) => {
      assert.equal(name, 'react-native-keychain');
      return {};
    },
    service,
    fetch
  );
  const ask = (mode, signal = new AbortController().signal) =>
    service.consult({keys, mode}, 'Pergunta', [], signal);
  return {ask, calls};
}
test('Combine three answers without sharing keys', async () => {
  const {ask, calls} = setup(['first', 'second', 'third', 'combined']);
  assert.equal((await ask('Fusão')).answer, 'combined');
  assert.equal(calls.length, 4);
  for (const {url, headers, body} of calls) {
    assert.doesNotMatch(url + body, /mock-/);
    const key = url.includes('google') ? keys.Gemini : url.includes('groq') ? keys.Groq : keys.Mistral;
    assert.equal(headers['x-goog-api-key'] || headers.Authorization.replace('Bearer ', ''), key);
  }
  for (const text of ['first', 'second', 'third']) assert.ok(calls[3].body.includes(text));
});
test('Single mode never fans out, partial failure returns one attributed answer', async () => {
  const {ask, calls} = setup(['single', null, null, 'remaining']);
  assert.equal((await ask('Groq')).answer, 'single');
  assert.equal(calls.length, 1);
  assert.deepEqual(await ask('Fusão'), {answer: 'remaining', source: 'Mistral · sem síntese'});
  assert.equal(calls.length, 4);
});
test('Abort before sending and total failure', async () => {
  const {ask, calls} = setup([]);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(ask('Fusão', controller.signal));
  assert.equal(calls.length, 0);
  await assert.rejects(ask('Fusão'));
  assert.equal(calls.length, 3);
});
test('Mistral Large 4 accepts text chunks without disclosing thinking or citations',async()=>{
 const {ask,calls}=setup([[
  {type:'thinking',thinking:[{type:'text',text:'privado'}]},
  {type:'text',text:'**Pluma** '},{type:'citation',text:'interno'},
  {type:'text',text:'responde.'}
 ],'Resposta simples',[{type:'thinking',thinking:[]}]]);
 assert.deepEqual(await ask('Mistral'),{answer:'**Pluma** responde.',source:'Mistral'});
 assert.equal(JSON.parse(calls[0].body).reasoning_effort,'low');
 assert.equal((await ask('Mistral')).answer,'Resposta simples');
 await assert.rejects(ask('Mistral'),/Resposta vazia/);
});
test('Fusion sends only final Mistral text to the judge',async()=>{
 const {ask,calls}=setup(['a','b',[{type:'thinking',text:'private'},{type:'text',text:'public'}],'done']);
 const result=await ask('Fusão');
 assert.match(result.source,/Mistral/);
 assert.match(calls[3].body,/public/);
 assert.doesNotMatch(calls[3].body,/private/);
});
