// Small bounded caches, scoped to the active account. Never persist account data in JS storage.
const resets = new Set<() => void>();
let generation = 0;
export function resetSession() {
  generation++;
  resets.forEach((reset) => reset());
}
export function sessionGeneration() {
  return generation;
}
export function forgetOnLogout(clear: () => void) {
  resets.add(clear);
}

export class Lru<V> {
  private rows = new Map<string, V>();
  constructor(private size: number) {}
  get(key: string) {
    const row = this.rows.get(key);
    if (row !== undefined) {
      this.rows.delete(key);
      this.rows.set(key, row);
    }
    return row;
  }
  set(key: string, row: V) {
    this.rows.delete(key);
    this.rows.set(key, row);
    if (this.rows.size > this.size) this.rows.delete(this.rows.keys().next().value!);
  }
  clear() {
    this.rows.clear();
  }
  delete(key: string) {
    this.rows.delete(key);
  }
}

// Keep decoded objects for unchanged documents. Firestore already supplies the final order.
export function decodeChanges<D extends {id: string}, T extends {id: string}>(
  previous: T[],
  docs: readonly D[],
  changed: ReadonlySet<string> | undefined,
  decode: (doc: D) => T
) {
  const known = new Map(previous.map((item) => [item.id, item]));
  let dirty = previous.length !== docs.length;
  const result = docs.map((doc, index) => {
    const prior = known.get(doc.id);
    const row = prior && changed && !changed.has(doc.id) ? prior : decode(doc);
    if (row !== previous[index]) dirty = true;
    return row;
  });
  return dirty ? result : previous;
}

// A head insert can evict a row from a limited query without deleting that document.
// Only carry the displaced tail into history. Deletes inside the head disappear.
export function stitch<T extends {id: string}>(before: T[], head: T[], older: T[], full: boolean) {
  const seen = new Set(head.map((row) => row.id));
  const tail: T[] = [];
  const accept = (item: T) => {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      tail.push(item);
    }
  };
  if (full && head.length) {
    const i = before.findIndex((row) => row.id === head[head.length - 1].id);
    if (i >= 0) before.slice(i + 1).forEach(accept);
  }
  older.forEach(accept);
  return tail;
}

export function sameKeys(a: Set<string>, b: Set<string>) {
  if (a.size !== b.size) return false;
  for (const id of a) if (!b.has(id)) return false;
  return true;
}

// Bound concurrent lookups, keep failures retryable and ignore results crossing a logout.
export function pool(limit: number) {
  let running = 0;
  const queue: Array<() => void> = [];
  function next() {
    while (queue.length && running < limit) queue.shift()!();
  }
  return function enqueue<V>(task: () => Promise<V>): Promise<V> {
    const token = generation;
    return new Promise<V>((resolve, reject) => {
      queue.push(() => {
        if (token !== generation) {
          reject(Error('Sessão encerrada'));
          return;
        }
        running++;
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            running--;
            next();
          });
      });
      next();
    });
  };
}
