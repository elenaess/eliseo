// Firestore document and event contracts recovered from Hermes bytecode of APK 36.
// Pure functions: no Firebase side effects. Server-side authorization is still required.
import { canManageClassroomRoles, getClassroomRole, type ClassroomRole, type Community } from './classroomRoles';

export type ClassroomCollection = 'announcements' | 'assignments' | 'materials';
export type ClassroomEvent = 'classroom_announcement' | 'assignment_created' | 'assignment_updated' | 'material_added';
const collections: readonly ClassroomCollection[] = ['announcements', 'assignments', 'materials'];
const events: readonly ClassroomEvent[] = ['classroom_announcement', 'assignment_created', 'assignment_updated', 'material_added'];
export const classroomOrder = { field: 'createdAt', direction: 'desc' } as const;
export const cleanText = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const id = (value: string) => {
  if (typeof value !== 'string' || !value.trim() || value.includes('/') || value === '.' || value === '..') {
    throw new Error('Invalid document ID');
  }
  return value;
};
function required(value: unknown, max: number, label: string) {
  const result = cleanText(value, max);
  if (!result) throw new Error(label + ' is required');
  return result;
}
export function classroomCollectionPath(serverId: string, collection: ClassroomCollection) {
  if (!collections.includes(collection)) throw new Error('Invalid classroom collection');
  return ['servers', id(serverId), collection] as const;
}
export function classroomAnnouncement<T>(text: unknown, createdBy: string, createdAt: T) {
  return { text: required(text, 1800, 'Announcement'), createdBy: id(createdBy), createdAt };
}
export type AssignmentInput = {title?: unknown; description?: unknown; dueAt?: unknown};
function assignmentFields(input: AssignmentInput) {
  return { title: required(input.title, 120, 'Title'), description: cleanText(input.description, 2500), dueAt: cleanText(input.dueAt, 80) };
}
export function classroomAssignment<T>(input: AssignmentInput, createdBy: string, createdAt: T) {
  return { ...assignmentFields(input), createdBy: id(createdBy), createdAt };
}
export function classroomAssignmentUpdate<T>(input: AssignmentInput, updatedAt: T) {
  return { ...assignmentFields(input), updatedAt };
}
export type MaterialInput = {title?: unknown; description?: unknown; url?: unknown};
export function classroomMaterial<T>(input: MaterialInput, createdBy: string, createdAt: T) {
  return { title: required(input.title, 120, 'Title'), description: cleanText(input.description, 1800), url: cleanText(input.url, 1200), createdBy: id(createdBy), createdAt };
}
export function classroomNotification(communityId: string, eventType: ClassroomEvent, targetId: string) {
  if (!events.includes(eventType)) throw new Error('Invalid classroom event');
  return { communityId: id(communityId), eventType, targetId: id(targetId) };
}
export function classroomRoleChange(community: Community, actorId: string, memberId: string, role: ClassroomRole) {
  id(actorId); id(memberId);
  if (!canManageClassroomRoles(community, actorId)) throw new Error('Teacher role required');
  if (!getClassroomRole(community, memberId)) throw new Error('Classroom member required');
  if (!['classroom_teacher','classroom_monitor','classroom_student'].includes(role)) throw new Error('Invalid classroom role');
  if (community.ownerId === memberId && role !== 'classroom_teacher') throw new Error('Cannot demote classroom owner');
  // Translate these intents to Firestore arrayUnion/arrayRemove only after
  // verifying the remote security rules and rechecking membership in a transaction.
  return {
    teacherIds: { operation: role === 'classroom_teacher' ? 'arrayUnion' : 'arrayRemove', memberId },
    monitorIds: { operation: role === 'classroom_monitor' ? 'arrayUnion' : 'arrayRemove', memberId },
  } as const;
}
