const fail = (status) => new Response(null, {status});
async function kadoSafetyIdentifier(uid) {
  const input = new TextEncoder().encode('plums-kado-v1:' + uid);
  const digest = await crypto.subtle.digest('SHA-256', input);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return 'usr_' + hex.slice(0, 32);
}
const valid = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
export function handler(authenticate, consult) {
  return async (req, env) => {
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/chat') return fail(404);
    const token = /^Bearer (\S{1,8192})$/.exec(req.headers.get('authorization') || '')?.[1];
    if (!token) return fail(401);
    let uid;
    try {
      uid = await authenticate(token);
    } catch {
      return fail(401);
    }
    if (!uid) return fail(401);
    if (!(await env.PER_USER.limit({key: uid})).success) return fail(429);
    if (!req.body || !req.headers.get('content-type')?.startsWith('application/json')) return fail(400);
    let data;
    try {
      const reader = req.body.getReader(),
        decoder = new TextDecoder();
      let raw = '',
        bytes = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if ((bytes += value.byteLength) > 49152) {
          await reader.cancel();
          return fail(413);
        }
        raw += decoder.decode(value, {stream: true});
      }
      data = JSON.parse(raw + decoder.decode());
    } catch {
      return fail(400);
    }
    const {mode, question, past = []} = data || {};
    if (
      !['Fast', 'Medium', 'High', 'Kado', 'Groq', 'Gemini'].includes(mode) ||
      !valid(question, 1500) ||
      !Array.isArray(past) ||
      past.length > 2 ||
      past.some((t) => !valid(t?.question, 1500) || !valid(t?.answer, 3200))
    )
      return fail(400);
    const keys = {Kado: env.KADO_API_KEY, Groq: env.GROQ_API_KEY, Gemini: env.GEMINI_API_KEY};
    if (!Object.values(keys).some(Boolean)) return fail(503);
    if (!(await env.SHARED.limit({key: 'pluma'})).success) return fail(429);
    try {
      const safetyIdentifier = await kadoSafetyIdentifier(uid);
      const routedMode = mode === 'Kado' ? 'Medium' : mode === 'Gemini' ? 'Fast' : mode === 'Groq' ? 'High' : mode;
      const {answer, source} = await consult({keys, mode:routedMode}, question, past, req.signal, {
        KADO_API_URL: env.KADO_API_URL,
        KADO_MODEL: env.KADO_MODEL,
        KADO_SAFETY_IDENTIFIER: safetyIdentifier,
      });
      return Response.json({answer, source}, {headers: {'Cache-Control': 'no-store'}});
    } catch (error) {
      const message = String(error?.message || '');
      if (message.includes(' · 429 · ')) return fail(429);
      return Response.json({error: message && message !== 'stop' ? message.slice(0, 240) : 'Provedor indisponível.'}, {status: 502, headers: {'Cache-Control': 'no-store'}});
    }
  };
}
