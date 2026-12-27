import {getIdToken} from '@react-native-firebase/auth';
import {auth} from './firebase';
import type {Mode} from './pluma';
export type Turn = {question: string; answer: string; source?: string};
export async function sharedPluma(
  uid: string,
  mode: Mode,
  question: string,
  past: Turn[],
  signal: AbortSignal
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
      past: past.slice(-2).map((t) => ({question: t.question, answer: t.answer.slice(0, 3200)})),
    }),
    signal,
  });
  if (result.status === 502 && mode === 'Mistral') {
    const {code} = await result.json().catch(()=>({}));
    if (code === 'provider_access') throw Error('A Mistral recusou a chave ou o acesso ao modelo.');
    if (code === 'provider_model') throw Error('A Mistral recusou o modelo ou os parâmetros.');
    if (code === 'provider_timeout') throw Error('A Mistral demorou para responder. Tente novamente.');
    if (code === 'provider_empty') throw Error('A Mistral não enviou texto final. Tente uma pergunta mais curta.');
    throw Error('Mistral indisponível. Tente novamente ou selecione outro modelo.');
  }
  if (!result.ok)
    throw Error(
      result.status === 429
        ? 'Muitas perguntas. Aguarde um minuto.'
        : result.status === 401
        ? 'Entre novamente na sua conta.'
        : result.status === 503
        ? 'Modelo indisponível. Selecione outro modelo.'
        : 'Não foi possível consultar a Pluma. Tente novamente.'
    );
  const {answer, source} = await result.json();
  if (typeof answer !== 'string' || !answer.trim() || typeof source !== 'string')
    throw Error('Resposta inválida.');
  return {answer, source};
}
