import {isSafeRemoteFileUrl} from './fileViewer';
/** APK 36 Hermes shapes 3320-3326 and 3302.
 * Recovery of document contracts and read-only parsing; no database writes.
 */
export type FeedEvent = {title: string; description: string; startsAt: string; location: string; organizer: string};
export type FeedOpportunity = {
  name: string; description: string; contractor: string; compensation: string; voluntary: boolean;
  opportunityType: string; locationMode: string; location: string;
};
export type FeedChoiceOption = {id:string; text:string};
export type FeedChoice = {choiceQuestion:string; choiceOptions:FeedChoiceOption[]; correctOptionId:string|null};
export type FeedAttachment = {fileUrl:string;fileKey:string;fileName:string;fileSize:number;fileContentType:string};
export type RecoveredRichPost =
  | {kind: 'event'; event: FeedEvent; opportunity?: never}
  | {kind: 'opportunity'; event?: never; opportunity: FeedOpportunity}
  | ({kind:'poll'} & FeedChoice)
  | ({kind:'quiz'} & FeedChoice)
  | ({kind:'file'} & FeedAttachment);
export type EventInput = Partial<FeedEvent>;
export type OpportunityInput = Partial<FeedOpportunity>;

const record = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const clean = (value: unknown, length: number) => typeof value === 'string' ? value.trim().slice(0, length) : '';
function required(value: unknown, length: number, label: string) {
  const text = clean(value, length);
  if (!text) throw new Error(label + ' obrigatório.');
  return text;
}
function docId(value: string) {
  if (typeof value !== 'string' || !value.trim() || value.includes('/') || value === '.' || value === '..') throw new Error('ID inválido.');
  return value;
}
export function toFeedEvent(input: EventInput): FeedEvent {
  return {
    title: required(input.title,160,'Nome do evento'),
    description: required(input.description,2000,'Descrição'),
    startsAt: required(input.startsAt,120,'Data e horário'),
    location: required(input.location,300,'Local ou link'),
    organizer: clean(input.organizer,160),
  };
}
export function toFeedOpportunity(input: OpportunityInput): FeedOpportunity {
  const voluntary = input.voluntary === true;
  return {
    name: required(input.name,180,'Nome da oportunidade'),
    description: required(input.description,2400,'Descrição'),
    contractor: clean(input.contractor,180),
    compensation: voluntary ? '' : clean(input.compensation,120),
    voluntary,
    opportunityType: required(input.opportunityType,120,'Tipo da vaga'),
    locationMode: required(input.locationMode,120,'Localização'),
    location: clean(input.location,300),
  };
}
export function buildEventPost<T>(authorId: string, input: EventInput, createdAt: T) {
  return {authorId:docId(authorId), text:'', kind:'event' as const, event:toFeedEvent(input), repostOf:null, repostAuthorId:null, createdAt};
}
export function buildOpportunityPost<T>(authorId: string, input: OpportunityInput, createdAt: T) {
  return {authorId:docId(authorId), text:'', kind:'opportunity' as const, opportunity:toFeedOpportunity(input), repostOf:null, repostAuthorId:null, createdAt};
}
export const eventInterestsPath = (postId: string) => ['posts',docId(postId),'interests'] as const;
export const eventInterestPath = (postId: string, uid: string) => [...eventInterestsPath(postId),docId(uid)] as const;
export const eventInterestDocument = <T>(uid: string, createdAt: T) => ({uid:docId(uid),createdAt});
export function eventInterestIntent<T>(postId: string, uid: string, currentlyInterested: boolean, createdAt: T) {
  const path = eventInterestPath(postId,uid);
  return currentlyInterested ? {operation:'delete' as const,path} : {operation:'set' as const,path,data:eventInterestDocument(uid,createdAt)};
}
function readOptions(value:unknown): FeedChoiceOption[] {
  if (!Array.isArray(value)) return [];
  const output:FeedChoiceOption[]=[];
  const seen=new Set<string>();
  for(const candidate of value.slice(0,100)){
    const option=record(candidate);
    // APK trimmed text and removed empty choices; reject duplicate/malformed IDs defensively.
    const id=clean(option?.id,100), text=clean(option?.text,2000);
    if(!id||!text||seen.has(id)) continue;
    seen.add(id);output.push({id,text});
  }
  return output;
}
export function buildChoicePost<T>(authorId:string,kind:'poll'|'quiz',question:string,options:FeedChoiceOption[],correctOptionId:string|null,createdAt:T){
  if(kind!=='poll'&&kind!=='quiz')throw new Error('Tipo de publicação inválido.');
  const choiceQuestion=required(question,500,'Enunciado');
  const choiceOptions=readOptions(options);
  if(choiceOptions.length<2||choiceOptions.length>6)throw new Error('Use entre 2 e 6 opções.');
  if(kind==='quiz'&&!choiceOptions.some(option=>option.id===correctOptionId))throw new Error('Escolha a resposta correta.');
  return {authorId:docId(authorId),text:'',kind,choiceQuestion,choiceOptions,correctOptionId:kind==='quiz'?correctOptionId:null,repostOf:null,repostAuthorId:null,createdAt};
}
export const choiceVotesPath=(postId:string)=>['posts',docId(postId),'votes'] as const;
export function choiceVoteIntent<T>(postId:string,uid:string,choiceOptions:readonly FeedChoiceOption[],optionId:string,votedAt:T){
  if(!choiceOptions.some(option=>option.id===optionId))throw new Error('Opção inválida.');
  return {operation:'set' as const,path:[...choiceVotesPath(postId),docId(uid)] as const,data:{optionId:docId(optionId),votedAt}};
}
export function summarizeChoiceVotes(votes:readonly {id:string;optionId:unknown}[], options:readonly FeedChoiceOption[],currentUid:string) {
  // Deduplicate by document ID, as Firestore has one vote document per account.
  const byUser=new Map<string,string>();
  const allowed=new Set(options.map(option=>option.id));
  for(const vote of votes) if(vote.id && typeof vote.optionId==='string' && allowed.has(vote.optionId)) byUser.set(vote.id,vote.optionId);
  const counts:Record<string,number>=Object.create(null);
  for(const id of allowed) counts[id]=0;
  for(const optionId of byUser.values()) counts[optionId]++;
  return {counts,total:byUser.size,selectedOptionId:byUser.get(currentUid)??null};
}
export function buildFilePost<T>(authorId:string,file:{url:string;key:string;name?:string;size?:number;contentType?:string},createdAt:T) {
  if(!isSafeRemoteFileUrl(file.url)||!file.key.trim())throw new Error('Arquivo inválido.');
  const fileSize=file.size??0;
  if(!Number.isSafeInteger(fileSize)||fileSize<0)throw new Error('Tamanho de arquivo inválido.');
  return {authorId:docId(authorId),text:'',kind:'file' as const,fileUrl:file.url,fileKey:file.key,
    fileName:clean(file.name,180)||'arquivo',fileSize,fileContentType:clean(file.contentType,200)||'application/octet-stream',
    repostOf:null,repostAuthorId:null,createdAt};
}
export function readRecoveredRichPost(value: unknown): RecoveredRichPost | undefined {
  const post = record(value);
  if (!post) return undefined;
  const event = record(post.event) ?? record(post.eventData);
  const opportunity = record(post.opportunity) ?? record(post.opportunityData);
  // Do not misclassify normal posts or interpret arbitrary URLs as an event.
  if (post.kind === 'event' && event) {
    const title = clean(event.title,160), description = clean(event.description,2000);
    if (!title || !description) return undefined;
    return {kind:'event',event:{title,description,startsAt:clean(event.startsAt,120),location:clean(event.location,300),organizer:clean(event.organizer,160)}};
  }
  if (post.kind === 'opportunity' && opportunity) {
    const name=clean(opportunity.name,180), description=clean(opportunity.description,2400);
    if (!name || !description) return undefined;
    const voluntary = opportunity.voluntary === true;
    return {kind:'opportunity',opportunity:{name,description,
      contractor:clean(opportunity.contractor,180),compensation:voluntary?'':clean(opportunity.compensation,120),
      voluntary,opportunityType:clean(opportunity.opportunityType,120),locationMode:clean(opportunity.locationMode,120),location:clean(opportunity.location,300)}};
  }
  if(post.kind==='poll'||post.kind==='quiz'){
    const choiceQuestion=clean(post.choiceQuestion,500);
    const choiceOptions=readOptions(post.choiceOptions);
    if(!choiceQuestion||choiceOptions.length<2||choiceOptions.length>6)return undefined;
    const correctOptionId=post.kind==='quiz'&&typeof post.correctOptionId==='string'&&choiceOptions.some(option=>option.id===post.correctOptionId)?post.correctOptionId:null;
    return {kind:post.kind,choiceQuestion,choiceOptions,correctOptionId};
  }
  if(post.kind==='file'&&isSafeRemoteFileUrl(post.fileUrl)){
    const fileSize=typeof post.fileSize==='number'||typeof post.fileSize==='string'?Number(post.fileSize):0;
    return {kind:'file',fileUrl:post.fileUrl,fileKey:clean(post.fileKey,1024),fileName:clean(post.fileName,180)||'arquivo',
      fileSize:Number.isSafeInteger(fileSize)&&fileSize>=0?fileSize:0,fileContentType:clean(post.fileContentType,200)||'application/octet-stream'};
  }
  return undefined;
}
export function richPostSearchText(post: RecoveredRichPost | undefined): string {
  if(post?.kind==='poll'||post?.kind==='quiz')return [post.choiceQuestion,...post.choiceOptions.map(option=>option.text)].join(' ');
  if(post?.kind==='file')return post.fileName;
  const content = post?.kind === 'event' ? post.event : post?.kind === 'opportunity' ? post.opportunity : undefined;
  return content ? Object.values(content).filter(value=>typeof value==='string').join(' ') : '';
}
