/* Run from mobile: node recovery-tests/v36.test.cjs
 * Only pure restored modules; no network/Firebase credentials or Android runtime needed.
 */
const {execFileSync} = require('node:child_process');
const {mkdtempSync, rmSync, writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = mkdtempSync(path.join(tmpdir(), 'psiu-v36-'));
const mobile = path.resolve(__dirname, '..');
let checked = 0;
function check(actual, expected) { assert.deepEqual(actual, expected); ++checked; }
async function main() {
  // An isolated tsconfig works with TypeScript 5 and 6. TS6 rejects explicit
  // input files on the command line if the React Native tsconfig is present.
  const config = path.join(out, 'tsconfig.recovery.json');
  const files = ['src/i18n/core.ts', 'src/recovered/v36/policy.ts', 'src/recovered/v36/classroomRoles.ts',
    'src/recovered/v36/complianceApi.ts', 'src/recovered/v36/driveQuota.ts', 'src/recovered/v36/classroomContracts.ts',
    'src/recovered/v36/callForeground.ts', 'src/recovered/v36/richFeed.ts', 'src/recovered/v36/fileViewer.ts'];
  writeFileSync(config, JSON.stringify({
    compilerOptions: {
      strict: true, skipLibCheck: true, target: 'ES2022', module: 'Node16', moduleResolution: 'Node16',
      lib: ['ES2022', 'DOM'], types: [], rootDir: path.join(mobile, 'src'), outDir: out,
    },
    files: files.map(file => path.join(mobile, file)),
  }));
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--project', config], {cwd: mobile, stdio: 'inherit'});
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
  const file = require(path.join(out, 'recovered/v36/fileViewer.js'));
  check(file.DRIVE_UPLOAD_EXTENSIONS.length,23);
  for(const ext of file.DRIVE_UPLOAD_EXTENSIONS)check(file.isAllowedDriveUpload('document.'+ext.toUpperCase()),true);
  for(const mime of file.DRIVE_UPLOAD_MIME_TYPES)check(file.isAllowedDriveUpload('file',mime),true);
  check(file.isAllowedDriveUpload('evil.exe','application/x-executable'),false);
  check(file.isAllowedDriveUpload('novel','application/epub+zip'),true);
  check(file.isAllowedDriveUpload('image','image/jpeg'),true);
  check(file.isAllowedDriveUpload('clip','video/mp4'),true);
  for(const [mime,name,kind] of [
    ['image/png','', 'image'],['','x.GIF','image'],['application/pdf','book','pdf'],
    ['application/octet-stream','book.PDF','pdf'],['application/epub+zip','book','epub'],['','book.epub','epub'],
    ['text/plain','file','web'],['','x.html','web'],['video/mp4','video','web'],['','x.webm','web'],
    ['application/vnd.ms-powerpoint','x','office'],['','x.docx','office'],['','x.xlsx','office'],
    ['application/zip','x.zip','unsupported'],['','x.exe','unsupported']
  ])check(file.inferInternalViewerKind(mime,name),kind);
  const remote='https://files.example.org/my%20book.epub?token=123%2B456';
  check(file.safeRemoteFileOrigin(remote),'https://files.example.org');
  check(file.isSafeRemoteFileUrl(remote),true);
  check(file.buildFileViewerParams({url:remote,fileName:'book.epub',contentType:'application/epub+zip'}),
    {title:'book.epub',url:remote,fileName:'book.epub',contentType:'application/epub+zip'});
  check(file.safeRemoteFileOrigin('HTTPS://EXAMPLE.ORG:443/files'),'https://example.org:443');
  for(const invalid of [null,123,'http://example.org/a','file:///data/file','content://private/file','https://',
    'https://user:password@example.org/file','https://%65xample.org/file','https://example.org/a b',
    'https://example.org/'+String.fromCharCode(92)+'other','https://example.org/'+String.fromCharCode(10)+'a']){
    check(file.isSafeRemoteFileUrl(invalid),false);
  }
  assert.throws(()=>file.buildFileViewerParams({url:'file:///private'})); ++checked;
  check(file.safeViewerFileName('../../privado.pdf').includes('/'),false);
  check(file.safeViewerFileName('....'),'arquivo');
  check(file.safeViewerFileName('a'.repeat(100)).length,70);
  const opts=[{id:'a',text:' Sim '},{id:'b',text:'Não'},{id:'c',text:' '}];
  const validOpts=[{id:'a',text:'Sim'},{id:'b',text:'Não'}];
  const poll=rich.buildChoicePost('author','poll',' Você quer? ',opts,'a',10);
  check(poll,{authorId:'author',text:'',kind:'poll',choiceQuestion:'Você quer?',choiceOptions:validOpts,correctOptionId:null,repostOf:null,repostAuthorId:null,createdAt:10});
  check(rich.readRecoveredRichPost(poll),{kind:'poll',choiceQuestion:'Você quer?',choiceOptions:validOpts,correctOptionId:null});
  check(rich.richPostSearchText(rich.readRecoveredRichPost(poll)),'Você quer? Sim Não');
  const quiz=rich.buildChoicePost('author','quiz','Questão',opts,'b',11);
  check(quiz.correctOptionId,'b');
  check(rich.readRecoveredRichPost(quiz).correctOptionId,'b');
  check(rich.readRecoveredRichPost({...quiz,correctOptionId:'invalid'}).correctOptionId,null);
  check(rich.readRecoveredRichPost({...poll,choiceOptions:[opts[0]]}),undefined);
  check(rich.buildChoicePost('author','poll','q'.repeat(600),opts,null,0).choiceQuestion.length,500);
  check(rich.buildChoicePost('author','poll','q',[...opts,{id:'a',text:'duplicate'}],null,0).choiceOptions,validOpts);
  check(rich.choiceVotesPath('post1'),['posts','post1','votes']);
  check(rich.choiceVoteIntent('post1','uid1',validOpts,'b',7),{operation:'set',path:['posts','post1','votes','uid1'],data:{optionId:'b',votedAt:7}});
  const summary=rich.summarizeChoiceVotes([{id:'u1',optionId:'a'},{id:'u2',optionId:'b'},{id:'u1',optionId:'b'},{id:'u3',optionId:'ignored'}],validOpts,'u1');
  check({...summary.counts},{a:0,b:2});
  check(summary.total,2);
  check(summary.selectedOptionId,'b');
  const attachment=rich.buildFilePost('author',{url:remote,key:'files/1',name:'book.epub',size:4096,contentType:'application/epub+zip'},12);
  check(attachment,{authorId:'author',text:'',kind:'file',fileUrl:remote,fileKey:'files/1',fileName:'book.epub',fileSize:4096,fileContentType:'application/epub+zip',repostOf:null,repostAuthorId:null,createdAt:12});
  check(rich.readRecoveredRichPost(attachment),{kind:'file',fileUrl:remote,fileKey:'files/1',fileName:'book.epub',fileSize:4096,fileContentType:'application/epub+zip'});
  check(rich.readRecoveredRichPost({...attachment,fileSize:'4096'}).fileSize,4096);
  check(rich.readRecoveredRichPost({...attachment,fileSize:-1}).fileSize,0);
  check(rich.readRecoveredRichPost({...attachment,fileSize:{valueOf(){throw Error('unexpected coercion');}}}).fileSize,0);
  check(rich.readRecoveredRichPost({...attachment,fileUrl:'file:///private'}),undefined);
  check(rich.richPostSearchText(rich.readRecoveredRichPost(attachment)),'book.epub');
  for(const bad of [
    ()=>rich.buildChoicePost('author','poll',' ',opts,null,1),
    ()=>rich.buildChoicePost('author','poll','q',[opts[0]],null,1),
    ()=>rich.buildChoicePost('author','poll','q',Array.from({length:7},(_,i)=>({id:String(i),text:'x'})),null,1),
    ()=>rich.buildChoicePost('author','quiz','q',opts,'missing',1),
    ()=>rich.choiceVoteIntent('post1','uid1',validOpts,'missing',1),
    ()=>rich.buildFilePost('author',{url:'http://files.example.org/a',key:'f'},1),
    ()=>rich.buildFilePost('author',{url:remote,key:'f',size:-1},1),
    ()=>rich.buildFilePost('author',{url:remote,key:' '},1)
  ]){assert.throws(bad); ++checked;}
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
