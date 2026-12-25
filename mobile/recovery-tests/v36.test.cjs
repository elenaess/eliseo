/* Run from mobile: node recovery-tests/v36.test.cjs
 * Only pure restored modules; no network/Firebase credentials or Android runtime needed.
 */
const {execFileSync} = require('node:child_process');
const {mkdtempSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = mkdtempSync(path.join(tmpdir(), 'psiu-v36-'));
const mobile = path.resolve(__dirname, '..');
let checked = 0;
function check(actual, expected) { assert.deepEqual(actual, expected); ++checked; }
async function main() {
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--strict', '--skipLibCheck', '--target', 'ES2022', '--module', 'Node16', '--moduleResolution', 'Node16', '--lib', 'ES2022,DOM', '--outDir', out,
    'src/i18n/core.ts', 'src/recovered/v36/policy.ts', 'src/recovered/v36/classroomRoles.ts', 'src/recovered/v36/complianceApi.ts', 'src/recovered/v36/driveQuota.ts'], {cwd: mobile, stdio: 'inherit'});
  const i18n = require(path.join(out, 'i18n/core.js'));
  const p = require(path.join(out, 'recovered/v36/policy.js'));
  const roles = require(path.join(out, 'recovered/v36/classroomRoles.js'));
  const {createComplianceApi} = require(path.join(out, 'recovered/v36/complianceApi.js'));
  check(i18n.SUPPORTED_LANGUAGES, ['pt-BR', 'en', 'es', 'fr']);
  const flatten = obj => Object.entries(obj).flatMap(([group, entries]) =>
    Object.entries(entries).map(([key, value]) => [group + '.' + key, value]));
  const base = flatten(i18n.catalogs['pt-BR']).map(([k]) => k);
  check(base.length, 813);
  for (const lang of i18n.SUPPORTED_LANGUAGES) {
    const entries = flatten(i18n.catalogs[lang]);
    check(entries.map(([k]) => k), base);
    for (const [key, value] of entries) check(i18n.translate(lang, key), value);
  }
  check(i18n.normalizeLanguage('pt_BR'), 'pt-BR');
  check(i18n.normalizeLanguage('fr-CA'), 'fr');
  check(i18n.normalizeLanguage('zh-CN'), 'pt-BR');
  check(i18n.translate('en', 'common.save'), 'Save');
  check(i18n.translate('en', 'common.todayAt', {time:'09:00'}).includes('09:00'), true);
  check(i18n.translate('es', 'missing.key'), 'missing.key');
  const shared = (ageLower, ageUpper) => ({status:'SHARED',ageLower,ageUpper});
  check(p.classifyPlayAgeSignal(shared(0,12)), 'AGE_0_12');
  check(p.classifyPlayAgeSignal(shared(13,15)), 'AGE_13_15');
  check(p.classifyPlayAgeSignal(shared(16,17)), 'AGE_16_17');
  check(p.classifyPlayAgeSignal(shared(18,null)), 'AGE_18_PLUS');
  check(p.classifyPlayAgeSignal(shared(13,18)), null);
  check(p.classifyPlayAgeSignal(shared(15,13)), null);
  check(p.classifyPlayAgeSignal({status:'NOT_SHARED',ageLower:18}), null);
  check(p.accessModeForCompliance(undefined), 'BLOCKED');
  check(p.accessModeForCompliance({}), 'BLOCKED');
  check(p.accessModeForCompliance({accountGeneration:'LEGACY'}), 'BLOCKED');
  check(p.accessModeForCompliance({accountGeneration:'LEGACY',onboardingState:'LEGACY_ACTIVE'}), 'LEGACY_FULL');
  const teen={accountGeneration:'NEW_COMPLIANCE',onboardingState:'ACTIVE',ageBand:'AGE_12_15'};
  check(p.accessModeForCompliance(teen), 'BLOCKED');
  check(p.accessModeForCompliance({...teen,guardianLinked:true}), 'LIMITED');
  check(p.canUseClassroom({...teen,guardianLinked:true}), true);
  check(p.canUseAudioCalls({...teen,guardianLinked:true}), true);
  check(p.canUseServers({...teen,guardianLinked:true}), false);
  check(p.canPublishVideo({...teen,guardianLinked:true}), false);
  check(p.canPublishScreenShare({...teen,guardianLinked:true}), false);
  check(p.accessModeForCompliance({...teen,ageBand:'AGE_16_PLUS'}), 'FULL');
  check(p.accessModeForCompliance({...teen,ageBand:'UNDER_12',guardianLinked:true}), 'BLOCKED');
  const classroom={type:'classroom',ownerId:'owner',members:['owner','teacher','monitor','student'],teacherIds:['teacher'],monitorIds:['monitor']};
  check(roles.getClassroomRole(classroom,'owner'),'classroom_teacher');
  check(roles.getClassroomRole(classroom,'teacher'),'classroom_teacher');
  check(roles.getClassroomRole(classroom,'monitor'),'classroom_monitor');
  check(roles.getClassroomRole(classroom,'student'),'classroom_student');
  check(roles.getClassroomRole(classroom,'outsider'),null);
  check(roles.canManageClassroomContent(classroom,'monitor'),true);
  check(roles.canManageClassroomRoles(classroom,'monitor'),false);
  check(roles.canManageClassroomRoles(classroom,'teacher'),true);
  check(roles.getClassroomRole({...classroom,type:'server'},'owner'),null);
  const quota = require(path.join(out, 'recovered/v36/driveQuota.js'));
  check(quota.driveLimitForVerifiedPlan('free'), 5368709120);
  check(quota.driveLimitForVerifiedPlan('plus'), 53687091200);
  check(quota.driveLimitForVerifiedPlan(null), 5368709120);
  const calls=[];
  const api=createComplianceApi(async()=> 'test-token',async(url,options)=>{
    calls.push({url,options});return {ok:true,json:async()=>({ok:true})};
  });
  await api.getComplianceState(); await api.requestGuardian(' Parent@EXAMPLE.COM ');
  check(calls[0].options.method,'GET');
  check(calls[0].options.headers.Authorization,'Bearer test-token');
  check(JSON.parse(calls[1].options.body),{email:'parent@example.com'});
  check(calls[1].url.endsWith('/v1/guardian/request'),true);
  await assert.rejects(createComplianceApi(async()=>'',async()=>{throw Error('should not call');}).getComplianceState(),/Authentication required/); ++checked;
  console.log('Psiu v36: ' + checked + ' assertions passed');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>rmSync(out,{recursive:true,force:true}));
