import {
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from '@react-native-firebase/firestore';
import {decodeChanges, stitch} from './flow';

type RecordId = {id: string};
export type Page<T> = {items: T[]; more: boolean; loading: boolean; error?: boolean};
export type PageHandle = {stop: () => void; more: () => void; active: (enabled: boolean) => void};
type Options<T> = {
  source: Query;
  size: number;
  decode: (doc: QueryDocumentSnapshot) => T;
  receive: (page: Page<T>) => void;
  fallback?: Query;
  descending?: boolean;
  timestamp?: string;
};

// Only the newest page stays live. Older documents use the snapshot cursor so equal
// timestamps are disambiguated by Firestore's implicit document ID ordering.
export function livePage<T extends RecordId>({
  source,
  size,
  decode,
  receive,
  fallback,
  descending = true,
  timestamp = 'createdAt',
}: Options<T>): PageHandle {
  let head: T[] = [],
    history: T[] = [],
    cursor: QueryDocumentSnapshot | undefined;
  let busy = false,
    hasMore = false,
    alive = true,
    serial = 0,
    legacy = false,
    failed = false;
  let paused = false,
    epoch = 0;
  const ordered = query(source, orderBy(timestamp, 'desc'));
  const publish = () => {
    if (!alive) return;
    const items = head.concat(history);
    receive({items: descending ? items : items.reverse(), more: hasMore, loading: busy, error: failed});
  };
  const apply = (snap: QuerySnapshot) => {
    if (!alive) return;
    const changes = snap.docChanges?.({includeMetadataChanges: true});
    const changed = changes && new Set(changes.map((change) => change.doc.id));
    const next = decodeChanges(head, snap.docs, changed, decode);
    if (legacy) {
      failed = false;
      head = next
        .slice()
        .sort(
          (a, b) =>
            ((b as any)[timestamp]?.toMillis?.() ?? Infinity) -
            ((a as any)[timestamp]?.toMillis?.() ?? Infinity)
        );
      publish();
      return;
    }
    const full = next.length === size;
    // A partial local snapshot must not overwrite a complete history on reconnect.
    if (
      snap.metadata?.fromCache &&
      head.length &&
      next.length < head.length &&
      !snap.metadata?.hasPendingWrites
    )
      return;
    const oldIds = new Set(head.map((item) => item.id));
    // A reconnect can completely replace the live window. Drop an unverified gap
    // instead of splicing two unrelated time ranges together.
    const overlap = head.length && next.some((row) => oldIds.has(row.id));
    if ((!full && !snap.metadata?.fromCache) || (!overlap && head.length)) {
      history = [];
      serial++;
      busy = false;
    }
    history = stitch(head, next, history, full);
    if (!history.length) {
      cursor = snap.docs[snap.docs.length - 1];
      hasMore = full || !!(snap.metadata?.fromCache && cursor);
    }
    head = next;
    if (!busy) failed = false;
    publish();
  };
  let stop = () => {};
  function fail(error: unknown) {
    if (!alive) return;
    if (!legacy && fallback && String((error as any)?.code).includes('failed-precondition')) {
      serial++;
      busy = false;
      legacy = true;
      cursor = undefined;
      history = [];
      head = [];
      hasMore = false;
      start();
      return;
    }
    if (String((error as any)?.code).includes('permission-denied')) {
      head = [];
      history = [];
      cursor = undefined;
    }
    hasMore = false;
    failed = true;
    serial++;
    busy = false;
    publish();
  }
  function start() {
    const current = ++epoch;
    const handle = onSnapshot(
      legacy && fallback ? fallback : query(ordered, limit(size)),
      {includeMetadataChanges: true},
      (snapshot) => {
        if (current === epoch) apply(snapshot);
      },
      (error) => {
        if (current === epoch) fail(error);
      }
    );
    if (current === epoch) stop = handle;
    else handle();
  }
  function active(enabled: boolean) {
    if (!alive || enabled !== paused) return;
    paused = !enabled;
    if (enabled) {
      failed = false;
      start();
    } else {
      epoch++;
      serial++;
      busy = false;
      stop();
    }
  }
  start();
  async function load() {
    if (!alive || paused || !cursor || busy || !hasMore || legacy) return;
    const token = ++serial;
    busy = true;
    failed = false;
    publish();
    try {
      const snap = await getDocs(query(ordered, startAfter(cursor), limit(size)));
      if (!alive || serial !== token) return;
      // A cached historical page may be sparse. Leave the server cursor
      // intact until the complete page is available, so reconnecting cannot skip unseen rows.
      if (snap.metadata?.fromCache) {
        failed = true;
        return;
      }
      history = stitch([], head, history.concat(snap.docs.map(decode)), false);
      if (snap.docs.length) cursor = snap.docs[snap.docs.length - 1];
      hasMore = snap.docs.length === size;
    } catch (error) {
      if (!alive || serial !== token) return;
      if (String((error as any)?.code).includes('permission-denied')) {
        epoch++;
        stop();
        fail(error);
        return;
      }
      failed = true;
    } finally {
      if (alive && serial === token) {
        busy = false;
        publish();
      }
    }
  }
  return {
    active,
    more: () => void load(),
    stop: () => {
      alive = false;
      serial++;
      epoch++;
      if (!paused) stop();
    },
  };
}
