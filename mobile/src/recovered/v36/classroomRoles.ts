/** Reconstructed from getCommunityType/getClassroomRole/canManageClassroom* in APK 36.
 * UI permissions only; Firestore rules must independently check membership and roles.
 */
export type Community = {
  type?: string;
  ownerId?: string;
  members?: readonly string[];
  teacherIds?: readonly string[];
  monitorIds?: readonly string[];
};
export type ClassroomRole = 'classroom_teacher' | 'classroom_monitor' | 'classroom_student';
export const getCommunityType = (community: Community | null | undefined): 'server' | 'classroom' =>
  community?.type === 'classroom' ? 'classroom' : 'server';

export function getClassroomRole(community: Community | null | undefined, uid: string | null | undefined): ClassroomRole | null {
  if (!community || !uid || getCommunityType(community) !== 'classroom' || !Array.isArray(community.members) || !community.members.includes(uid)) return null;
  if (community.ownerId === uid || (Array.isArray(community.teacherIds) && community.teacherIds.includes(uid))) return 'classroom_teacher';
  if (Array.isArray(community.monitorIds) && community.monitorIds.includes(uid)) return 'classroom_monitor';
  return 'classroom_student';
}
export function canManageClassroomContent(community: Community | null | undefined, uid: string | null | undefined) {
  const role = getClassroomRole(community, uid);
  return role === 'classroom_teacher' || role === 'classroom_monitor';
}
export function canManageClassroomRoles(community: Community | null | undefined, uid: string | null | undefined) {
  return getClassroomRole(community, uid) === 'classroom_teacher';
}
