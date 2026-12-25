/** APK 36 Hermes shapes 3323-3326 and 3302.
 * Recovery of document contracts and read-only parsing; no database writes.
 */
export type FeedEvent = {title: string; description: string; startsAt: string; location: string; organizer: string};
export type FeedOpportunity = {
  name: string; description: string; contractor: string; compensation: string; voluntary: boolean;
  opportunityType: string; locationMode: string; location: string;
};
export type RecoveredRichPost =
  | {kind: 'event'; event: FeedEvent; opportunity?: never}
  | {kind: 'opportunity'; event?: never; opportunity: FeedOpportunity};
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
  return undefined;
}
export function richPostSearchText(post: RecoveredRichPost | undefined): string {
  const content = post?.kind === 'event' ? post.event : post?.kind === 'opportunity' ? post.opportunity : undefined;
  return content ? Object.values(content).filter(value=>typeof value==='string').join(' ') : '';
}
