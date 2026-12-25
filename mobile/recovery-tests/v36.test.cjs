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
    'src/i18n/core.ts', 'src/recovered/v36/policy.ts', 'src/recovered/v36/classroomRoles.ts', 'src/recovered/v36/complianceApi.ts', 'src/recovered/v36/driveQuota.ts', 'src/recovered/v36/classroomContracts.ts', 'src/recovered/v36/callForeground.ts', 'src/recovered/v36/richFeed.ts'], {cwd: mobile, stdio: 'inherit'});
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
  const cc = require(path.join(out, 'recovered/v36/classroomContracts.js'));
  check(cc.classroomCollectionPath('community1','announcements'), ['servers','community1','announcements']);
  check(cc.classroomCollectionPath('community1','assignments'), ['servers','community1','assignments']);
  check(cc.classroomCollectionPath('community1','materials'), ['servers','community1','materials']);
  check(cc.classroomOrder, {field:'createdAt',direction:'desc'});
  check(cc.classroomAnnouncement('  hello  ','teacher','timestamp'), {text:'hello',createdBy:'teacher',createdAt:'timestamp'});
  check(cc.classroomAnnouncement('a'.repeat(2000),'teacher',1).text.length,1800);
  check(cc.classroomAssignment({title:'  homework ',description:' x ',dueAt:' tomorrow '},'teacher',2), {title:'homework',description:'x',dueAt:'tomorrow',createdBy:'teacher',createdAt:2});
  const longAssignment=cc.classroomAssignment({title:'t'.repeat(130),description:'d'.repeat(2600),dueAt:'x'.repeat(90)},'teacher',2);
  check([longAssignment.title.length,longAssignment.description.length,longAssignment.dueAt.length],[120,2500,80]);
  check(cc.classroomAssignmentUpdate({title:'new'},3), {title:'new',description:'',dueAt:'',updatedAt:3});
  check(cc.classroomMaterial({title:' Book ',description:' Intro ',url:' https://example.com '},'teacher',4), {title:'Book',description:'Intro',url:'https://example.com',createdBy:'teacher',createdAt:4});
  const longMaterial=cc.classroomMaterial({title:'a'.repeat(130),description:'b'.repeat(1900),url:'c'.repeat(1300)},'teacher',5);
  check([longMaterial.title.length,longMaterial.description.length,longMaterial.url.length],[120,1800,1200]);
  for(const eventType of ['classroom_announcement','assignment_created','assignment_updated','material_added'])
    check(cc.classroomNotification('community1',eventType,'item1'), {communityId:'community1',eventType,targetId:'item1'});
  check(cc.classroomRoleChange(classroom,'teacher','student','classroom_teacher'),{teacherIds:{operation:'arrayUnion',memberId:'student'},monitorIds:{operation:'arrayRemove',memberId:'student'}});
  check(cc.classroomRoleChange(classroom,'owner','teacher','classroom_monitor'),{teacherIds:{operation:'arrayRemove',memberId:'teacher'},monitorIds:{operation:'arrayUnion',memberId:'teacher'}});
  check(cc.classroomRoleChange(classroom,'owner','monitor','classroom_student'),{teacherIds:{operation:'arrayRemove',memberId:'monitor'},monitorIds:{operation:'arrayRemove',memberId:'monitor'}});
  for(const [fn, pattern] of [
    [()=>cc.classroomAnnouncement(' ','teacher',1),/required/],
    [()=>cc.classroomAssignment({},'teacher',1),/required/],
    [()=>cc.classroomMaterial({title:null},'teacher',1),/required/],
    [()=>cc.classroomCollectionPath('server/sub','materials'),/Invalid document ID/],
    [()=>cc.classroomCollectionPath('server','other'),/Invalid classroom collection/],
    [()=>cc.classroomNotification('server','unknown','item'),/Invalid classroom event/],
    [()=>cc.classroomRoleChange(classroom,'monitor','student','classroom_teacher'),/Teacher role required/],
    [()=>cc.classroomRoleChange(classroom,'teacher','outsider','classroom_monitor'),/Classroom member required/],
    [()=>cc.classroomRoleChange(classroom,'teacher','owner','classroom_student'),/Cannot demote classroom owner/],
    [()=>cc.classroomRoleChange(classroom,'teacher','student','unknown'),/Invalid classroom role/],
  ]) { assert.throws(fn,pattern); ++checked; }
  const quota = require(path.join(out, 'recovered/v36/driveQuota.js'));
  check(quota.driveLimitForVerifiedPlan('free'), 5368709120);
  check(quota.driveLimitForVerifiedPlan('plus'), 53687091200);
  check(quota.driveLimitForVerifiedPlan(null), 5368709120);
  const {createCallForegroundCoordinator} = require(path.join(out, 'recovered/v36/callForeground.js'));
  const transitions = [];
  const native = createCallForegroundCoordinator({
    async start(title) { transitions.push(['start',title]); },
    async stop() { transitions.push(['stop']); },
    async setSpeakerphone(enabled) { transitions.push(['route',enabled]); return enabled; },
  });
  check(native.available,true);
  check(await native.start('session-a','Chamada A'),true);
  check(await native.start('session-a','Chamada A'),true);
  check(await native.start('session-b','Chamada B'),false);
  check(await native.stop('session-b'),false);
  check(await native.setSpeakerphone('session-a',false),false);
  await assert.rejects(native.setSpeakerphone('session-b',true),/indisponível/); ++checked;
  check(await native.stop('session-a'),true);
  check(await native.start('session-b','Chamada B'),true);
  check(await native.stop('session-a'),false);
  check(await native.setSpeakerphone('session-b',true),true);
  check(await native.stop('session-b'),true);
  check(transitions,[['start','Chamada A'],['route',false],['stop'],['start','Chamada B'],['route',true],['stop']]);
  const unavailable = createCallForegroundCoordinator(undefined);
  check(unavailable.available,false);
  check(await unavailable.start('x','x'),false);
  check(await unavailable.stop('x'),false);
  const race = [];
  let unblock;
  const delayed = createCallForegroundCoordinator({
    start() { race.push('start'); return new Promise(resolve=>{unblock=resolve;}); },
    async stop() { race.push('stop'); },
    async setSpeakerphone(enabled) {return enabled;},
  });
  const starting = delayed.start('session-race','x');
  const stopping = delayed.stop('session-race');
  await Promise.resolve();
  check(race,['start']);
  unblock();
  check(await starting,true);
  check(await stopping,true);
  check(race,['start','stop']);
  let attempts=0;
  const retry = createCallForegroundCoordinator({
    async start() { if (++attempts===1) throw new Error('permission denied'); },
    async stop() {},
    async setSpeakerphone() {return false;},
  });
  await assert.rejects(retry.start('x','x'),/permission denied/); ++checked;
  check(await retry.start('x','x'),true);
  await assert.rejects(retry.setSpeakerphone('x',true),/não foi alterada/); ++checked;
  check(await retry.stop('x'),true);
  const rich = require(path.join(out, 'recovered/v36/richFeed.js'));
  const event = {title:'Palestra',description:'Discussão',startsAt:'14/09 18h',location:'Sala 1',organizer:'Grupo'};
  const eventPost=rich.buildEventPost('author',event,5);
  check(eventPost,{authorId:'author',text:'',kind:'event',event,repostOf:null,repostAuthorId:null,createdAt:5});
  check(rich.readRecoveredRichPost(eventPost),{kind:'event',event});
  check(rich.readRecoveredRichPost({kind:'event',eventData:event}),{kind:'event',event});
  check(rich.richPostSearchText(rich.readRecoveredRichPost(eventPost)),Object.values(event).join(' '));
  check(rich.readRecoveredRichPost({text:'Post normal',event}),undefined);
  check(rich.readRecoveredRichPost({kind:'event',event:{title:'',description:123}}),undefined);
  check(rich.readRecoveredRichPost(null),undefined);
  const longEvent=rich.toFeedEvent({title:'a'.repeat(170),description:'d'.repeat(2100),startsAt:'x'.repeat(130),location:'l'.repeat(310),organizer:'o'.repeat(170)});
  check(Object.values(longEvent).map(x=>x.length),[160,2000,120,300,160]);
  check(rich.toFeedEvent({...event,organizer:undefined}).organizer,'');
  const opportunity={name:'Estágio',description:'Pesquisa',contractor:'Grupo',compensation:'R$ 800',voluntary:false,opportunityType:'Estágio',locationMode:'Local',location:'Campus'};
  const opportunityPost=rich.buildOpportunityPost('author',opportunity,9);
  check(opportunityPost,{authorId:'author',text:'',kind:'opportunity',opportunity,repostOf:null,repostAuthorId:null,createdAt:9});
  check(rich.readRecoveredRichPost(opportunityPost),{kind:'opportunity',opportunity});
  check(rich.toFeedOpportunity({...opportunity,voluntary:true}).compensation,'');
  check(rich.readRecoveredRichPost({kind:'opportunity',opportunity:{...opportunity,voluntary:true}}).opportunity.compensation,'');
  const longOpportunity=rich.toFeedOpportunity({...opportunity,name:'n'.repeat(200),description:'d'.repeat(2500),contractor:'c'.repeat(190),compensation:'r'.repeat(150),location:'l'.repeat(310)});
  check([longOpportunity.name.length,longOpportunity.description.length,longOpportunity.contractor.length,longOpportunity.compensation.length,longOpportunity.location.length],[180,2400,180,120,300]);
  check(rich.eventInterestsPath('event1'),['posts','event1','interests']);
  check(rich.eventInterestPath('event1','user1'),['posts','event1','interests','user1']);
  check(rich.eventInterestDocument('user1',3),{uid:'user1',createdAt:3});
  check(rich.eventInterestIntent('event1','user1',false,3),{operation:'set',path:['posts','event1','interests','user1'],data:{uid:'user1',createdAt:3}});
  check(rich.eventInterestIntent('event1','user1',true,3),{operation:'delete',path:['posts','event1','interests','user1']});
  for (const bad of [
    ()=>rich.toFeedEvent({...event,title:'  '}),
    ()=>rich.toFeedEvent({...event,description:''}),
    ()=>rich.toFeedEvent({...event,startsAt:''}),
    ()=>rich.toFeedEvent({...event,location:''}),
    ()=>rich.toFeedOpportunity({...opportunity,name:''}),
    ()=>rich.toFeedOpportunity({...opportunity,description:''}),
    ()=>rich.eventInterestPath('bad/id','user'),
  ]) {assert.throws(bad); ++checked;}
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
