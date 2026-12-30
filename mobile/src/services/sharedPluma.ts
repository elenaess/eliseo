import {getIdToken} from '@react-native-firebase/auth';
import {auth} from './firebase';
import type {Mode} from './pluma';
import type {PlumaAction} from './plumaActions';
import type {PlumaImageInput} from './plumaEngine';
export type Turn = {question: string; answer: string; source?: string; quality?: Mode; action?: PlumaAction; actionStatus?: 'pending'|'done'|'cancelled'; actionError?: string; imageUri?: string; answerImage?: string};
export async function sharedPluma(
  uid: string,
  mode: Mode,
  question: string,
  past: Turn[],
  signal: AbortSignal,
  image?: PlumaImageInput
) {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw Error('Entre novamente na sua conta.');
  const token = await getIdToken(user);
  if (signal.aborted || auth.currentUser?.uid !== uid) throw Error('Sessão encerrada.');
  const result = await fetch('https://pluma-plums.eliseeo.workers.dev/chat', {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: JSON.stringify({
      mode,
      question,
      ...(image ? {image} : {}),
      past: past.slice(-2).map((t) => ({question: t.question, answer: t.answer.slice(0, 3200)})),
    }),
    signal,
  });
  if (!result.ok) {
    let detail = '';
    if (result.status === 502) {
      try {
        const body = await result.json();
        if (typeof body?.error === 'string') detail = body.error.slice(0, 240);
      } catch {}
    }
    throw Error(
      result.status === 429
        ? 'Muitas perguntas. Aguarde um minuto.'
        : result.status === 401
        ? 'Entre novamente na sua conta.'
        : result.status === 503
        ? 'Nenhum provedor está configurado no Worker. Configure os Secrets da Cloudflare.'
        : detail || 'Não foi possível consultar a Pluma. Tente novamente.'
    );
  }
  const {answer, source} = await result.json();
  if (typeof answer !== 'string' || !answer.trim() || typeof source !== 'string')
    throw Error('Resposta inválida.');
  return {answer, source};
}

export async function generatePlumaImage(uid: string, prompt: string, signal: AbortSignal) {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw Error('Entre novamente na sua conta.');
  const token = await getIdToken(user);
  const response = await fetch('https://pluma-plums.eliseeo.workers.dev/image', {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: JSON.stringify({prompt}),
    signal,
  });
  if (!response.ok) {
    let message = 'Não foi possível criar a imagem agora.';
    try { const data = await response.json(); if (typeof data.error === 'string') message = data.error; } catch {}
    throw Error(message);
  }
  const result = await response.json();
  if (!['image/png','image/jpeg','image/webp'].includes(result.mimeType) || typeof result.data !== 'string' || result.data.length > 5_000_000) throw Error('A imagem recebida é inválida.');
  return {mimeType: result.mimeType as PlumaImageInput['mimeType'], data: result.data as string};
}
