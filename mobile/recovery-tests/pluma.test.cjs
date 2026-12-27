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
const keys = {Groq: 'mock-groq', Gemini: 'mock-gemini'};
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
test('GPT and Gemini each call only their selected provider',async()=>{
  for (const mode of ['Groq','Gemini']) {
    const {ask,calls}=setup(['ok']);
    assert.deepEqual(await ask(mode),{answer:'ok',source:mode});
    assert.equal(calls.length,1);
    const [{url,headers,body}]=calls;
    assert.match(url,mode==='Groq'?/api[.]groq[.]com/:/generativelanguage[.]googleapis[.]com/);
    assert.equal(headers['x-goog-api-key']||headers.Authorization.replace('Bearer ',''),keys[mode]);
    assert.doesNotMatch(url+body,/mock-/);
  }
});
test('Unsupported modes and cancellation never send requests',async()=>{
 const {ask,calls}=setup([]);
 for(const mode of ['Mistral','Fusão'])await assert.rejects(ask(mode));
 await assert.rejects(ask('Groq',AbortSignal.abort()));
 assert.equal(calls.length,0);
});
