const fs = require('node:fs'),
  path = require('node:path');
const lib = path.join(__dirname, 'node_modules/firebase-tools/lib');
const auth = require(lib + '/auth.js');
const rules = require(lib + '/gcp/rules.js');
const project = 'eliseeo',
  service = 'cloud.firestore';
async function current() {
  const releases = await rules.listAllReleases(project);
  const target = releases.find((r) => r.name === 'projects/' + project + '/releases/' + service);
  if (!target?.rulesetName) throw Error('Banco padrão sem regras publicadas.');
  return target.rulesetName;
}
async function publish() {
  const account = auth.getGlobalDefaultAccount();
  if (!account) throw Error('Faça login no Firebase.');
  const options = {project};
  auth.setActiveAccount(options, account);
  await require(lib + '/requireAuth.js').requireAuth(options);
  const before = await current(),
    files = await rules.getRulesetContent(before);
  if (files.length !== 1) throw Error('Há mais de um arquivo de regras. Nada alterado.');
  const {merge} = await import('./merge.mjs');
  const next = merge(files[0].content, fs.readFileSync('plums.rules', 'utf8'));
  if (next === files[0].content) return console.log('Regras já atualizadas.');
  const dir = path.join(require('node:os').homedir(), '.plums-backups');
  fs.mkdirSync(dir, {recursive: true, mode: 0o700});
  const backup = path.join(dir, 'firestore-' + Date.now() + '.rules');
  fs.writeFileSync(backup, files[0].content, {mode: 0o600});
  console.log('Backup', backup, before);
  const updated = [{name: files[0].name, content: next}];
  const checked = await rules.testRuleset(project, updated);
  const errors = checked.body?.issues?.filter((i) => i.severity === 'ERROR');
  if (errors?.length) throw Error(JSON.stringify(errors));
  const created = await rules.createRuleset(project, updated);
  if ((await current()) !== before)
    throw Error('As regras mudaram durante a publicação. Execute de novo.');
  await rules.updateRelease(project, created, service);
  if ((await current()) !== created) throw Error('Não foi possível confirmar a versão publicada.');
  console.log('Regras publicadas', created);
}
publish().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
