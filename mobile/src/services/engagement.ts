import {collection, doc, getCountFromServer, getDoc, query, where} from '@react-native-firebase/firestore';
import {auth, db} from './firebase';
import {forgetOnLogout, Lru, pool, sessionGeneration} from './flow';

export type Totals = {likes: number; comments: number};
const summaries = new Lru<{value: Totals; expires: number}>(300);
const reactions = new Lru<{value: {liked: boolean; shares: number}; expires: number}>(160);
const awaiting = new Map<string, Promise<Totals>>();
const fetching = new Map<string, Promise<{liked: boolean; shares: number}>>();
const listeners = new Map<string, Set<() => void>>();
const schedule = pool(3);
const details = pool(3);
forgetOnLogout(() => {
  summaries.clear();
  reactions.clear();
  awaiting.clear();
  fetching.clear();
  listeners.clear();
});
const scoped = (post: string) => JSON.stringify([auth.currentUser?.uid, post]);
export function watchInvalidation(id: string, fn: () => void) {
  const k = scoped(id),
    group = listeners.get(k) ?? new Set();
  group.add(fn);
  listeners.set(k, group);
  return () => {
    group.delete(fn);
    if (!group.size && listeners.get(k) === group) listeners.delete(k);
  };
}
export function invalidate(id: string) {
  const k = scoped(id);
  summaries.delete(k);
  reactions.delete(k);
  awaiting.delete(k);
  fetching.delete(k);
  listeners.get(k)?.forEach((f) => f());
}
export function cachedTotals(id: string) {
  return summaries.get(scoped(id))?.value;
}
export function totals(id: string) {
  const k = scoped(id),
    ready = summaries.get(k);
  if (ready && ready.expires > Date.now()) return Promise.resolve(ready.value);
  const active = awaiting.get(k);
  if (active) return active;
  const generation = sessionGeneration();
  const promise = schedule(async () => {
    const [likes, comments] = await Promise.all(
      ['likes', 'comments'].map(
        async (group) => (await getCountFromServer(collection(db, 'posts', id, group))).data().count
      )
    );
    const value = {likes, comments};
    if (generation === sessionGeneration() && awaiting.get(k) === promise)
      summaries.set(k, {value, expires: Date.now() + 45000});
    return value;
  }).finally(() => {
    if (awaiting.get(k) === promise) awaiting.delete(k);
  });
  awaiting.set(k, promise);
  return promise;
}
export async function reaction(id: string, original: string, rich: boolean) {
  const k = scoped(id),
    ready = reactions.get(k),
    uid = auth.currentUser?.uid,
    generation = sessionGeneration();
  if (ready && ready.expires > Date.now()) return ready.value;
  if (!uid) throw Error('Sessão encerrada');
  const pending = fetching.get(k);
  if (pending) return pending;
  const task = details(async () => {
    const [like, shares] = await Promise.all([
      getDoc(doc(db, 'posts', id, 'likes', uid)),
      rich
        ? 0
        : getCountFromServer(query(collection(db, 'posts'), where('repostOf', '==', original))).then(
            (s) => s.data().count
          ),
    ]);
    const value = {liked: like.exists(), shares};
    if (sessionGeneration() === generation && fetching.get(k) === task)
      reactions.set(k, {value, expires: Date.now() + 30000});
    return value;
  }).finally(() => {
    if (fetching.get(k) === task) fetching.delete(k);
  });
  fetching.set(k, task);
  return task;
}
