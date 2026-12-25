/** Behavior reconstructed from APK 36 Hermes functions. A client preview is never
 * authoritative authorization. Only authenticated server state and rules may grant access.
 * Unknown and inconsistent records deliberately fail closed (unlike the old legacy default).
 */
export type AgeBand = 'UNDER_12' | 'AGE_12_15' | 'AGE_16_PLUS' | 'UNKNOWN';
export type SignalBand = 'AGE_0_12' | 'AGE_13_15' | 'AGE_16_17' | 'AGE_18_PLUS';
export type AccessMode = 'BLOCKED' | 'LIMITED' | 'FULL' | 'LEGACY_FULL';
export type ComplianceProfile = {
  accountGeneration?: 'LEGACY' | 'NEW_COMPLIANCE';
  onboardingState?: 'LEGACY_ACTIVE' | 'ACTIVE' | 'TERMS_PENDING' | 'AGE_PENDING' | 'AGE_FAILED' | 'GUARDIAN_PENDING' | 'AGE_VERIFICATION_BLOCKED';
  ageBand?: AgeBand;
  guardianLinked?: boolean;
  guardianEligibility?: string;
};
export type PlayAgeSignal = {status: string; ageLower?: number | null; ageUpper?: number | null; ageRangeSource?: string | null};

export function classifyPlayAgeSignal(signal: PlayAgeSignal): SignalBand | null {
  if (signal.status !== 'SHARED') return null;
  const {ageLower: lower, ageUpper: upper} = signal;
  if (lower == null || !Number.isInteger(lower) || lower < 0) return null;
  if (upper != null && (!Number.isInteger(upper) || upper < lower)) return null;
  if (lower === 0 && upper != null && upper <= 12) return 'AGE_0_12';
  if (lower >= 13 && lower <= 15 && upper != null && upper <= 15) return 'AGE_13_15';
  if (lower >= 16 && lower <= 17 && upper != null && upper <= 17) return 'AGE_16_17';
  if (lower >= 18 && upper == null) return 'AGE_18_PLUS';
  return null;
}

export function accessModeForCompliance(profile: ComplianceProfile | null | undefined): AccessMode {
  if (!profile) return 'BLOCKED';
  if (profile.ageBand === 'UNDER_12') return 'BLOCKED';
  if (profile.accountGeneration === 'LEGACY' && profile.onboardingState === 'LEGACY_ACTIVE') return 'LEGACY_FULL';
  if (profile.accountGeneration !== 'NEW_COMPLIANCE' || profile.onboardingState !== 'ACTIVE') return 'BLOCKED';
  if (profile.ageBand === 'AGE_16_PLUS') return 'FULL';
  if (profile.ageBand === 'AGE_12_15' && profile.guardianLinked === true) return 'LIMITED';
  return 'BLOCKED';
}

const full = (p: ComplianceProfile | null | undefined) => {
  const mode = accessModeForCompliance(p);
  return mode === 'FULL' || mode === 'LEGACY_FULL';
};
export const canUseServers = full;
export const canPublishVideo = full;
export const canPublishScreenShare = full;
export const canUseClassroom = (p: ComplianceProfile | null | undefined) => full(p) || accessModeForCompliance(p) === 'LIMITED';
export const canUseAudioCalls = canUseClassroom;
export const canActAsGuardian = (p: ComplianceProfile | null | undefined) =>
  full(p) && p?.guardianEligibility === 'VERIFIED_18_PLUS';

const errors: Record<string, string> = {
  APP_NOT_OWNED: 'age.playAgeAppNotOwned', PLAY_STORE_NOT_FOUND: 'age.playAgePlayStoreMissing',
  PLAY_STORE_VERSION_OUTDATED: 'age.playAgePlayStoreOutdated', PLAY_SERVICES_NOT_FOUND: 'age.playAgePlayServicesMissing',
  PLAY_SERVICES_VERSION_OUTDATED: 'age.playAgePlayServicesOutdated', NETWORK_ERROR: 'age.playAgeNetwork',
  CANNOT_BIND_TO_SERVICE: 'age.playAgeTemporary', CLIENT_TRANSIENT_ERROR: 'age.playAgeTemporary',
  SDK_VERSION_OUTDATED: 'age.playAgeSdkOutdated', API_NOT_AVAILABLE: 'age.playAgeApiUnavailable',
  NATIVE_MODULE_MISSING: 'age.playAgeInternal',
};
export function playAgeSignalsErrorKey(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  return Object.prototype.hasOwnProperty.call(errors, code) ? errors[code] : 'age.playAgeInternal';
}
