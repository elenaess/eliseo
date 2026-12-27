const fail = (status) => new Response(null, {status});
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
      !['Groq', 'Gemini', 'Mistral', 'Fusão'].includes(mode) ||
      !valid(question, 1500) ||
      !Array.isArray(past) ||
      past.length > 2 ||
      past.some((t) => !valid(t?.question, 1500) || !valid(t?.answer, 3200))
    )
      return fail(400);
    const keys = {Groq: env.GROQ_API_KEY, Mistral: env.MISTRAL_API_KEY, Gemini: env.GEMINI_API_KEY};
    if (mode === 'Fusão' ? Object.values(keys).filter(Boolean).length < 2 : !keys[mode])
      return fail(503);
    if (!(await env.SHARED.limit({key: 'pluma'})).success) return fail(429);
    try {
      const {answer, source} = await consult({keys, mode}, question, past, req.signal);
      return Response.json({answer, source}, {headers: {'Cache-Control': 'no-store'}});
    } catch (error) {
      const message = String(error?.message || '');
      if (message.includes(' · 429 · ')) return fail(429);
      if (mode === 'Mistral') {
        const reason = message.split(' · ')[1] || '';
        const code = ['401','403'].includes(reason) ? 'provider_access'
          : ['400','404','422'].includes(reason) ? 'provider_model'
          : reason.startsWith('Tempo esgotado') ? 'provider_timeout'
          : reason.startsWith('Resposta vazia') ? 'provider_empty'
          : 'provider_unavailable';
        return Response.json({code}, {status:502,headers:{'Cache-Control':'no-store'}});
      }
      return fail(502);
    }
  };
}
