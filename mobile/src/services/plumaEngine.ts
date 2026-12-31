export const providers = ['Kado', 'Groq', 'Gemini'] as const;
export type Provider = (typeof providers)[number];
export type Mode = 'Fast' | 'Medium' | 'High';
export type Config = {mode: Mode; keys: Partial<Record<Provider, string>>};
export type RuntimeConfig = {KADO_API_URL?: string; KADO_MODEL?: string; KADO_SAFETY_IDENTIFIER?: string};

export const models = {
  Kado: 'Modelo principal · Cloudflare',
  Groq: 'openai/gpt-oss-120b',
  Gemini: 'gemini-4-hydrogen',
};
const endpoints = {
  Groq: 'https://api.groq.com/openai/v1/chat/completions',
  Gemini:
    'https://generativelanguage.googleapis.com/v1beta/models/' + models.Gemini + ':generateContent',
};
const system =
  'Você é Pluma, a assistente oficial do Plums. Todos os modelos que você usa são Pluma: mantenha a mesma identidade, memória fornecida na conversa e estilo. Fale em português brasileiro, com humor leve e natural e gírias cariocas e paulistas sem exagerar (por exemplo: pô, maneiro, daora, mano, tá ligado). Seja acolhedora sem forçar intimidade. Adapte o tom ao assunto: em tarefas acadêmicas e importantes, priorize clareza, precisão e responsabilidade. Não invente fontes, fatos ou referências; explicite incertezas e peça contexto quando necessário. Nunca afirme ser humana. Quando o usuário pedir explicitamente para publicar um post, criar uma enquete ou criar um evento no Plums, não diga que já fez. Primeiro apresente um resumo e, ao final da resposta, emita exatamente um bloco [[PLUMS_ACTION]] seguido de JSON e depois [[/PLUMS_ACTION]]. Formatos permitidos: post {\"type\":\"post\",\"text\":\"string\",\"mentions\":[\"username\"]}; poll {\"type\":\"poll\",\"question\":\"string\",\"options\":[\"opção 1\",\"opção 2\"]} com 2 a 6 opções; event {\"type\":\"event\",\"title\":\"string\",\"description\":\"string\",\"startsAt\":\"string\",\"location\":\"string\"}. Use JSON válido com aspas duplas. Para menções, inclua apenas usernames sem @ no array mentions e mantenha o @ no texto se apropriado. Se faltar informação essencial para enquete ou evento, faça uma pergunta em vez de emitir ação. Nunca emita bloco de ação para pedidos ambíguos, hipotéticos, exemplos ou quando o usuário não pediu para executar. A interface sempre pedirá confirmação antes de gravar.';
type Message = {role: 'user' | 'assistant'; content: string};
export type PlumaImageInput = {mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string};

async function ask(
  name: Provider,
  key: string,
  messages: Message[],
  signal: AbortSignal,
  runtime: RuntimeConfig,
  image?: PlumaImageInput,
  ai?: any
) {
  if (signal.aborted) throw Error('stop');
  const controller = new AbortController(),
    stop = () => controller.abort();
  signal.addEventListener('abort', stop);
  const timeout = setTimeout(stop, 25000);
  try {
    const gemini = name === 'Gemini';
    let endpoint = endpoints[name as 'Groq' | 'Gemini'];
    let body: Record<string, unknown>;
    if (name === 'Kado') {
      if (!runtime.KADO_API_URL || !runtime.KADO_MODEL) throw Error('Kado · Configure URL e modelo na Cloudflare.');
      let url: URL;
      try { url = new URL(runtime.KADO_API_URL); } catch { throw Error('Kado · URL inválida na Cloudflare.'); }
      if (url.protocol !== 'https:') throw Error('Kado · A URL precisa usar HTTPS.');
      const path = url.pathname.replace(/\/+$/, '');
      endpoint = (path.endsWith('/chat/completions') ? url : new URL(path + '/chat/completions', url.origin)).toString();
      body = {
        model: runtime.KADO_MODEL,
        messages: [{role: 'system', content: system}, ...messages],
        max_tokens: 2200,
        ...(runtime.KADO_SAFETY_IDENTIFIER ? {safety_identifier: runtime.KADO_SAFETY_IDENTIFIER} : {}),
      };
    } else {
      body = gemini
        ? {
            systemInstruction: {parts: [{text: system}]},
            contents: messages.map((m, index) => ({
              role: m.role === 'user' ? 'user' : 'model',
              parts: [
                {text: m.content},
                ...(image && index === messages.length - 1 && m.role === 'user'
                  ? [{inlineData: {mimeType: image.mimeType, data: image.data}}]
                  : []),
              ],
            })),
            generationConfig: {maxOutputTokens: 2200},
          }
        : {
            model: models.Groq,
            messages: [{role: 'system', content: system}, ...messages],
            max_completion_tokens: 2200,
          };
    }
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(gemini ? {'x-goog-api-key': key} : {Authorization: 'Bearer ' + key}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok)
      throw Error(
        name +
          ' · ' +
          response.status +
          ' · ' +
          ([401, 403].includes(response.status)
            ? 'Confira a chave e a permissão para usar este modelo.'
            : response.status === 429
            ? 'Cota ou limite de chamadas atingido.'
            : [400, 404].includes(response.status)
            ? 'Modelo ou parâmetros indisponíveis nesta conta.'
            : 'Serviço indisponível.')
      );
    const json = await response.json();
    const rawContent = gemini
      ? json.candidates?.[0]?.content?.parts
          ?.filter((p: any) => !p.thought)
          .map((p: any) => p.text)
          .filter((part: unknown) => typeof part === 'string')
          .join('')
      : json.choices?.[0]?.message?.content ?? json.choices?.[0]?.text;
    const content = typeof rawContent === 'string'
      ? rawContent
      : Array.isArray(rawContent)
      ? rawContent.map((part: any) => typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : '').join('')
      : '';
    if (!content.trim()) {
      const detail = typeof json.error?.message === 'string' ? json.error.message.slice(0, 180) : '';
      throw Error(name + ' · ' + (detail || 'Resposta vazia ou formato incompatível. Confira o endpoint OpenAI-compatible e o modelo.'));
    }
    return content.trim();
  } catch (error) {
    if (controller.signal.aborted && !signal.aborted) throw Error(name + ' · Tempo esgotado.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', stop);
  }
}


async function askCloudflareVision(image: PlumaImageInput, question: string, ai: any, signal: AbortSignal) {
  if (!ai?.run) throw Error('Cloudflare Workers AI não está habilitado.');
  if (signal.aborted) throw Error('stop');
  const result = await ai.run('@cf/meta/llama-3.2-11b-vision-instruct', {
    prompt: 'Responda em português brasileiro. Analise a imagem com atenção e responda à pergunta. Se não conseguir identificar algo, diga isso claramente. Pergunta: ' + question,
    image: 'data:' + image.mimeType + ';base64,' + image.data,
    max_tokens: 1200,
    temperature: 0.3,
  });
  const answer = typeof result?.response === 'string' ? result.response : typeof result?.result === 'string' ? result.result : '';
  if (!answer.trim()) throw Error('O modelo de visão retornou uma resposta vazia.');
  return answer.trim();
}

export async function consult(
  config: Config,
  question: string,
  past: {question: string; answer: string}[],
  signal: AbortSignal,
  runtime: RuntimeConfig = {},
  image?: PlumaImageInput,
  ai?: any
) {
  const preferred = config.mode;
  // Every preset has a fallback chain so one unavailable provider cannot break the whole chat.
  const order: Provider[] = image ? ['Gemini'] : preferred === 'Fast' ? ['Gemini','Kado','Groq'] : preferred === 'Medium' ? ['Kado','Gemini','Groq'] : preferred === 'High' ? ['Kado','Groq','Gemini'] : [];
  if (!order.length) throw Error('Nível de resposta indisponível.');
  const messages: Message[] = past.slice(-2).flatMap((x) => [
    {role: 'user' as const, content: x.question},
    {role: 'assistant' as const, content: x.answer.slice(0, 3200)},
  ]);
  messages.push({role: 'user', content: question});
  const failures: string[] = [];
  if (image) {
    try {
      const answer = await askCloudflareVision(image, question, ai, signal);
      return {answer, source: 'Cloudflare Vision'};
    } catch (error) {
      if (signal.aborted) throw error;
      const detail = error instanceof Error ? error.message : 'falha desconhecida';
      failures.push('Cloudflare Vision: ' + detail);
      console.error('Pluma vision request failed:', detail.slice(0, 180));
    }
  }
  for (const name of order) {
    const key = config.keys[name];
    if (!key) continue;
    try {
      return {answer: await ask(name, key, messages, signal, runtime, image), source: name};
    } catch (error) {
      if (signal.aborted) throw error;
      const detail = error instanceof Error ? error.message : 'falha desconhecida';
      failures.push(name + ': ' + detail);
      // Keep provider diagnostics in Worker logs, never in the public chat response.
      console.error('Pluma provider request failed:', name, detail.slice(0, 180));
    }
  }
  if (!order.some((name) => config.keys[name])) throw Error(image ? 'Não foi possível analisar a imagem. Verifique a configuração do serviço de visão.' : 'Nenhum serviço de resposta está configurado.');
  throw Error('A Pluma não conseguiu responder agora. Tente novamente em instantes.');
}

export async function generateImage(prompt: string, ai: any, signal: AbortSignal) {
  if (!ai?.run) throw Error('Cloudflare Workers AI não está habilitado neste Worker.');
  if (signal.aborted) throw Error('stop');
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal.addEventListener('abort', stop);
  const timer = setTimeout(stop, 55000);
  try {
    const result = await ai.run('@cf/black-forest-labs/flux-1-schnell', {prompt, steps: 4});
    const data = result?.image;
    if (typeof data !== 'string' || !data.length || data.length > 5_000_000) {
      throw Error('O FLUX não retornou uma imagem válida.');
    }
    return {mimeType: 'image/jpeg', data};
  } catch (error) {
    if (controller.signal.aborted && !signal.aborted) throw Error('A criação da imagem demorou demais.');
    const detail = error instanceof Error ? error.message : 'Serviço indisponível.';
    throw Error(detail.slice(0, 200));
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
