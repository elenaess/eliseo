/** Exact binary quotas found in APK 36. Use only with a server-verified Plus state.
 * The legacy beta e-mail hash is intentionally NOT recovered or published.
 * This helper is display logic; quota enforcement must remain on the server.
 */
export const ELISEO_DRIVE_FREE_LIMIT_BYTES = 5 * 1024 ** 3;
export const ELISEO_DRIVE_PLUS_LIMIT_BYTES = 50 * 1024 ** 3;
export const ELISEO_DRIVE_LIMIT_BYTES = ELISEO_DRIVE_FREE_LIMIT_BYTES;
export function driveLimitForVerifiedPlan(verifiedPlan: 'free' | 'plus' | null | undefined) {
  return verifiedPlan === 'plus' ? ELISEO_DRIVE_PLUS_LIMIT_BYTES : ELISEO_DRIVE_FREE_LIMIT_BYTES;
}
