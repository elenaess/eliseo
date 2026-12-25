import type {SignalBand} from './policy';

/** Exact route names and payload keys recovered from the original bytecode.
 * Not wired to login until the live worker's authorization, response schema and
 * age-signal verification are reviewed. No cached or synthetic state can bypass it.
 */
export const COMPLIANCE_API_URL = 'https://eliseo-auth.eliseeo.workers.dev';
export type TokenProvider = () => Promise<string>;
type Transport = typeof fetch;
export function createComplianceApi(getToken: TokenProvider, transport: Transport = fetch) {
  async function request(path: string, payload?: Record<string, unknown>): Promise<unknown> {
    const token = await getToken();
    if (!token?.trim()) throw new Error('Authentication required');
    const response = await transport(COMPLIANCE_API_URL + path, {
      method: payload === undefined ? 'GET' : 'POST',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token},
      ...(payload === undefined ? {} : {body: JSON.stringify(payload)}),
    });
    if (!response.ok) throw Object.assign(new Error('Compliance request failed'), {status: response.status});
    return response.json();
  }
  return {
    getComplianceState: () => request('/v1/compliance/state'),
    initializeNewComplianceAccount: (authProvider: string) => request('/v1/compliance/initialize', {authProvider}),
    acceptTerms: (termsVersion: string) => request('/v1/terms/accept', {termsVersion}),
    submitPlayAgeSignal: (signalBand: SignalBand, purpose: 'ACCOUNT' | 'GUARDIAN_ELIGIBILITY' = 'ACCOUNT') =>
      request('/v1/compliance/age-signal', {signalBand, purpose}),
    requestGuardian: (email: string) => request('/v1/guardian/request', {email: email.trim().toLowerCase()}),
    resolveGuardianToken: (token: string) => request('/v1/guardian/resolve', {token}),
    acceptGuardian: (token: string) => request('/v1/guardian/accept', {token}),
    declineGuardian: (token: string) => request('/v1/guardian/decline', {token}),
  };
}
