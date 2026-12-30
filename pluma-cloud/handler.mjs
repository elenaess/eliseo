const fail = (status) => new Response(null, {status});
async function kadoSafetyIdentifier(uid) {
  const input = new TextEncoder().encode('plums-kado-v1:' + uid);
  const digest = await crypto.subtle.digest('SHA-256', input);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return 'usr_' + hex.slice(0, 32);
}
const valid = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
export function handler(authenticate, consult, generateImage, searchWeb) {
  return async (req, env) => {
    const route = new URL(req.url).pathname;
    if (req.method !== 'POST' || !['/chat','/image'].includes(route)) return fail(404);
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
        if ((bytes += value.byteLength) > (route === '/image' ? 7_000_000 : 5_000_000)) {
          await reader.cancel();
          return fail(413);
        }
        raw += decoder.decode(value, {stream: true});
      }
      data = JSON.parse(raw + decoder.decode());
    } catch {
      return fail(400);
    }
    if (route === '/image') {
      const prompt = data?.prompt;
      if (!valid(prompt, 1500) || !generateImage || !env.GEMINI_API_KEY) return fail(400);
      if (!(await env.SHARED.limit({key: 'pluma-image'})).success) return fail(429);
      try {
        const image = await generateImage(prompt.trim(), env.GEMINI_API_KEY, req.signal);
        return Response.json(image, {headers: {'Cache-Control': 'no-store'}});
      } catch (error) {
        const message = String(error?.message || '');
        return Response.json({error: message.slice(0, 200) || 'Serviço de imagens indisponível.'}, {status: 502, headers: {'Cache-Control': 'no-store'}});
      }
    }
    const {mode, question, past = [], image} = data || {};
    if (
      !['Fast', 'Medium', 'High'].includes(mode) ||
      !valid(question, 1500) ||
      !Array.isArray(past) ||
      past.length > 2 ||
      past.some((t) => !valid(t?.question, 1500) || !valid(t?.answer, 3200)) ||
      (image !== undefined && (!['image/jpeg','image/png','image/webp'].includes(image?.mimeType) || !valid(image?.data, 4_000_000) || !/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)))
    )
      return fail(400);
    const keys = {Kado: env.KADO_API_KEY, Groq: env.GROQ_API_KEY, Gemini: env.GEMINI_API_KEY};
    if (!Object.values(keys).some(Boolean)) return fail(503);
    if (!(await env.SHARED.limit({key: 'pluma'})).success) return fail(429);
    try {
      const safetyIdentifier = await kadoSafetyIdentifier(uid);
      let prompt = question;
      if (searchWeb && /\\b(pesquis(a|e)|na web|fontes|referências|notícias|hoje|atualizado|atualizada|mais recente|preço atual)\\b/i.test(question)) {
        const results = await searchWeb(question, env);
        if (results.length) prompt += '\\n\\nPesquise e use somente estes resultados como contexto inicial. Diferencie o que está confirmado do que é apenas resumo de busca. Inclua links Markdown para as fontes usadas:\\n' + results.map((item) => '- ' + item.title + ' — ' + item.snippet + ' (' + item.url + ')').join('\\n');
      }
      const {answer, source} = await consult({keys, mode}, prompt, past, req.signal, {
        KADO_API_URL: env.KADO_API_URL,
        KADO_MODEL: env.KADO_MODEL,
        KADO_SAFETY_IDENTIFIER: safetyIdentifier,
      }, image);
      return Response.json({answer, source}, {headers: {'Cache-Control': 'no-store'}});
    } catch (error) {
      const message = String(error?.message || '');
      if (message.includes(' · 429 · ')) return fail(429);
      return Response.json({error: message && message !== 'stop' ? message.slice(0, 240) : 'Provedor indisponível.'}, {status: 502, headers: {'Cache-Control': 'no-store'}});
    }
  };
}
