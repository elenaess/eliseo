// Deterministic JS workload. No credentials, device, SDK or network required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript'),
  fs = require('node:fs'),
  path = require('node:path');
const flush = () => new Promise((resolve) => setImmediate(resolve));
const doc = (id, data = {}) => ({
  id: String(id),
  metadata: {hasPendingWrites: false},
  data: () => data,
  exists: () => true,
});
const snap = (docs, changed = docs, fromCache = false) => ({
  docs,
  metadata: {fromCache},
  docChanges: () => changed.map((doc) => ({doc})),
});
const range = (n, start = 0) => Array.from({length: n}, (_, i) => i + start);
function setup() {
  const auth = {currentUser: {uid: 'me'}},
    listeners = [],
    reads = [],
    writes = [],
    counts = [],
    pushes = [];
  let maps = 0;
  const api = {
    getFirestore: () => ({}),
    query: (source, ...clauses) => ({source, clauses}),
    where: (...args) => args,
    limit: (n) => n,
    orderBy: (...args) => args,
    startAfter: (d) => d.id,
    collection: (_, ...parts) => parts.join('/'),
    doc: (_, ...parts) => [typeof _ === 'string' ? _ : null, ...parts].filter(Boolean).join('/'),
    onSnapshot: (q, options, fn, fail) => {
      if (typeof options === 'function') {
        fail = fn;
        fn = options;
      }
      const ref = {q, fn, fail, stopped: false};
      listeners.push(ref);
      return () => {
        ref.stopped = true;
      };
    },
    getDoc: async (id) => {
      reads.push(id);
      return doc(id.split('/').pop(), {username: 'Ana'});
    },
    getCountFromServer: async (q) => {
      counts.push(q);
      return {data: () => ({count: 7})};
    },
    getDocs: async () => snap([]),
    increment: (n) => n,
    serverTimestamp: () => 1,
    writeBatch: () => {
      const ops = [];
      return {
        set: (...args) => ops.push(args),
        update: (...args) => ops.push(args),
        commit: async () => {
          writes.push(ops);
        },
      };
    },
  };
  const modules = {
    '@react-native-firebase/firestore': api,
    '@react-native-firebase/auth': {getAuth: () => auth},
    '../recovered/v36/richFeed': {
      readRecoveredRichPost: () => {
        maps++;
      },
    },
    '@react-native-documents/picker': {},
    './push': {
      notifyDmMessage: async (m) => pushes.push(m),
      notifyServerMessage: async (m) => pushes.push(m),
    },
  };
  function load(name) {
    if (modules[name]) return modules[name];
    assert.match(name, /^\.\/[a-z]+$/i);
    const source = fs.readFileSync(path.join(__dirname, '../src/services', name + '.ts'), 'utf8');
    const code = ts.transpileModule(source, {
      compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
    }).outputText;
    const result = (modules[name] = {});
    new Function('exports', 'require', code)(result, load);
    return result;
  }
  return {api, load, auth, listeners, reads, maps: () => maps, writes, counts, pushes};
}
test('50 posts and 100 single edits preserve 49 object references per update', () => {
  const x = setup();
  let page;
  const h = x.load('./media').postPages((p) => (page = p));
  const docs = range(50).map((i) => doc(i, {text: 'a'}));
  const [listener] = x.listeners;
  listener.fn(snap(docs));
  for (const i of range(100)) {
    const j = i % 50,
      prior = page.items;
    docs[j] = doc(j, {text: String(i)});
    listener.fn(snap(docs, [docs[j]]));
    assert.equal(page.items.filter((v, index) => v === prior[index]).length, 49);
  }
  assert.equal(x.maps(), 150);
  assert.equal(x.listeners.length, 1);
  h.stop();
  assert.ok(listener.stopped);
});
test('50 unique peers and 100 changes produce the first list synchronously and reuse 50 reads', async () => {
  const x = setup(),
    fb = x.load('./firebase');
  let page;
  const docs = range(50).map((i) => doc(i, {members: ['me', 'u' + i], lastMessage: 'ola'}));
  const h = fb.conversationPages('me', (p) => (page = p));
  const listener = x.listeners[0];
  // Legacy no-index route can return 50 rows at once.
  listener.fail({code: 'firestore/failed-precondition'});
  const fallback = x.listeners[1];
  fallback.fn(snap(docs));
  assert.equal(page.items.length, 50);
  assert.equal(x.reads.length, 0);
  await flush();
  assert.equal(page.items[0].otherUser.username, 'Ana');
  for (const i of range(100)) {
    const j = i % 50;
    docs[j] = doc(j, {members: ['me', 'u' + j], lastMessage: String(i)});
    fallback.fn(snap(docs, [docs[j]]));
    await flush();
  }
  assert.equal(x.reads.length, 50);
  h.stop();
  assert.ok(fallback.stopped);
  x.load('./flow').resetSession();
  assert.equal(fb.peekPerson('u1'), undefined);
});
test('1000 messages, one live query, concurrent taps, equal timestamps, inserts, edits and deletes', async () => {
  const x = setup(),
    data = range(1000).map((i) => doc(i, {createdAt: 42, text: String(i)}));
  let page,
    fetches = 0;
  x.api.getDocs = async (q) => {
    fetches++;
    const first = Number(q.clauses[0]) + 1;
    return snap(data.slice(first, first + 60));
  };
  const h = x.load('./media').chatPages('me', {conversationId: 'dm'}, (p) => (page = p));
  const [listener] = x.listeners;
  listener.fn(snap(data.slice(0, 60)));
  while (page.more && fetches < 20) {
    h.more();
    h.more();
    await flush();
  }
  assert.equal(fetches, 16);
  assert.equal(page.items.length, 1000);
  assert.equal(x.listeners.length, 1);
  const added = doc('new', {text: 'nova'}),
    head = [added, ...data.slice(0, 59)];
  listener.fn(snap(head, [added]));
  assert.equal(page.items.length, 1001);
  assert.equal(page.items.at(-1).id, 'new');
  assert.equal(new Set(page.items.map((row) => row.id)).size, 1001);
  const edited = doc('new', {text: 'editada'});
  head[0] = edited;
  listener.fn(snap(head, [edited]));
  assert.equal(page.items.at(-1).text, 'editada');
  listener.fn(snap(data.slice(0, 60), [data[59]]));
  assert.equal(page.items.length, 1000);
  assert.equal(page.items.at(-1).id, '0');
  h.stop();
});
test('cancelled older-page fetch, delayed callbacks and account isolation', async () => {
  const x = setup();
  let release,
    count = 0;
  x.api.getDocs = () => new Promise((r) => (release = r));
  const media = x.load('./media'),
    dst = {serverId: 's', channelId: 'c', conversationId: 'room'};
  const h = media.chatPages('me', dst, () => count++);
  const input = snap(range(60).map((i) => doc(i)));
  x.listeners[0].fn(input);
  h.more();
  const previous = count;
  h.stop();
  release(snap([doc(60)]));
  x.listeners[0].fn(input);
  await flush();
  assert.equal(count, previous);
  assert.equal(media.recentMessages('me', dst).length, 60);
  assert.deepEqual(media.recentMessages('other', dst), []);
  x.load('./flow').resetSession();
  assert.deepEqual(media.recentMessages('me', dst), []);
});
test('server aggregates coalesce duplicate work, expire on invalidation and avoid collection listeners', async () => {
  const x = setup(),
    e = x.load('./engagement');
  const results = await Promise.all(range(50).map(() => e.totals('same')));
  assert.deepEqual(results[0], {likes: 7, comments: 7});
  assert.equal(x.counts.length, 2);
  assert.equal(x.listeners.length, 0);
  await e.totals('same');
  assert.equal(x.counts.length, 2);
  e.invalidate('same');
  await e.totals('same');
  assert.equal(x.counts.length, 4);
});
test('atomic direct send, failed acknowledgement, double tap retry and separate voice-free text channel', async () => {
  const x = setup(),
    out = x.load('./outbox'),
    original = x.api.writeBatch;
  x.api.writeBatch = () => ({
    set() {},
    update() {},
    commit: async () => {
      throw Error('permission-denied');
    },
  });
  const destination = {conversationId: 'dm', otherUid: 'you'};
  const msg = {uid: 'me', text: 'Olá', id: 'stable', destination};
  out.dispatchMessage(msg);
  await flush();
  assert.equal(out.failedMessages('me', destination)[0].id, 'stable');
  assert.equal(x.pushes.length, 0);
  x.api.writeBatch = original;
  out.dispatchMessage(msg);
  out.dispatchMessage(msg);
  await flush();
  out.dispatchMessage(msg);
  await flush();
  assert.equal(x.writes.length, 1);
  assert.equal(x.writes[0].length, 2);
  assert.equal(x.writes[0][0][1]['unreadCounts.you'], 1);
  assert.equal(x.writes[0][1][0], 'conversations/dm/messages/stable');
  assert.equal(x.pushes.length, 1);
  assert.equal(out.failedMessages('me', destination).length, 0);
  out.dispatchMessage({
    ...msg,
    id: 'server',
    destination: {conversationId: 's', serverId: 's', channelId: 'c'},
  });
  await flush();
  assert.equal(x.writes[1].length, 1);
  assert.equal(x.writes[1][0][0], 'servers/s/channels/c/messages/server');
  x.auth.currentUser = {uid: 'other'};
  out.dispatchMessage(msg);
  await flush();
  assert.equal(x.writes.length, 2);
});
test('cache capacity, LRU refresh and in-flight invalidation', async () => {
  const x = setup(),
    flow = x.load('./flow'),
    cache = new flow.Lru(2);
  cache.set('a', 1);
  cache.set('b', 2);
  cache.get('a');
  cache.set('c', 3);
  assert.equal(cache.get('b'), undefined);
  let finish;
  x.api.getDoc = () => new Promise((r) => (finish = r));
  const fb = x.load('./firebase');
  const old = fb.resolvePerson('u');
  await flush();
  flow.resetSession();
  finish(doc('u', {username: 'ana'}));
  await old;
  assert.equal(fb.peekPerson('u'), undefined);
});
test('100 pause/resume cycles keep only one listener, reject late work and clear revoked data', async () => {
  const x = setup(),
    media = x.load('./media'),
    dst = {conversationId: 'dm'};
  let page,
    deliveries = 0,
    release;
  const h = media.chatPages('me', dst, (p) => {
    page = p;
    deliveries++;
  });
  const docs = range(60).map((i) => doc(i));
  x.listeners[0].fn(snap(docs));
  x.api.getDocs = () => new Promise((r) => (release = r));
  h.more();
  for (let i = 0; i < 100; i++) {
    const original = x.listeners.at(-1);
    const mark = deliveries;
    h.active(false);
    h.active(false);
    assert.ok(original.stopped);
    original.fn(snap([]));
    original.fail({code: 'permission-denied'});
    assert.equal(deliveries, mark);
    h.active(true);
    h.active(true);
    assert.equal(x.listeners.length, i + 2);
    const current = x.listeners.at(-1);
    current.fn(snap(docs.slice(0, 3), undefined, true));
    assert.equal(page.items.length, 60);
    current.fn(snap(docs));
    assert.equal(page.loading, false);
    assert.equal(x.listeners.filter((l) => !l.stopped).length, 1);
  }
  release(snap([doc('late')]));
  await flush();
  assert.equal(page.items.length, 60);
  x.listeners.at(-1).fail({code: 'firestore/permission-denied'});
  assert.equal(page.items.length, 0);
  assert.equal(page.error, true);
  assert.equal(media.recentMessages('me', dst).length, 0);
  h.stop();
});
test('metadata-only acknowledgement updates only the pending message, offline cursor never skips rows', async () => {
  const x = setup();
  let page;
  const h = x.load('./media').chatPages('me', {conversationId: 'dm'}, (p) => (page = p));
  const docs = range(60).map((i) => doc(i));
  docs[0].metadata.hasPendingWrites = true;
  x.listeners[0].fn(snap(docs));
  const previous = page.items;
  assert.equal(previous.at(-1).pending, true);
  docs[0] = doc(0);
  x.listeners[0].fn(snap(docs, [docs[0]]));
  assert.equal(page.items.at(-1).pending, false);
  assert.equal(page.items[0], previous[0]);
  const cursors = [];
  x.api.getDocs = async (q) => {
    cursors.push(q.clauses[0]);
    return snap([doc(61)], undefined, true);
  };
  h.more();
  await flush();
  assert.equal(page.items.length, 60);
  assert.ok(page.error);
  x.api.getDocs = async (q) => {
    cursors.push(q.clauses[0]);
    return snap([doc(60), doc(61)]);
  };
  h.more();
  await flush();
  assert.equal(page.items.length, 62);
  assert.equal(page.error, false);
  assert.deepEqual(cursors, ['59', '59']);
  h.stop();
});
test('concurrent cards share reaction lookups and cannot repopulate invalidated counts', async () => {
  const x = setup(),
    e = x.load('./engagement');
  const a = Array.from({length: 12}, () => e.reaction('post', 'post', false));
  e.invalidate('post');
  await Promise.all(a);
  assert.equal(x.reads.length, 1);
  assert.equal(x.counts.length, 1);
  await e.reaction('post', 'post', false);
  assert.equal(x.counts.length, 2);
});
test('post preview scoped by account and comments have a fixed live window', async () => {
  const x = setup(),
    media = x.load('./media'),
    feed = x.load('./feed');
  const post = {id: 'p', authorId: 'me', text: 'abc'};
  media.rememberPost(post);
  assert.equal(media.postPreview('p'), post);
  x.auth.currentUser = {uid: 'other'};
  assert.equal(media.postPreview('p'), undefined);
  x.auth.currentUser = {uid: 'me'};
  x.load('./flow').resetSession();
  assert.equal(media.postPreview('p'), undefined);
  let page;
  const channel = feed.commentPages('p', (p) => (page = p));
  const listener = x.listeners[0];
  assert.equal(listener.q.clauses[0], 40);
  listener.fn(snap(range(40).map((i) => doc(i, {text: String(i)}))));
  assert.equal(page.items.at(-1).id, '0');
  assert.equal(page.more, true);
  x.api.getDocs = async () => snap([doc(40)]);
  channel.more();
  await flush();
  assert.equal(page.items[0].id, '40');
  assert.equal(page.more, false);
  assert.equal(x.listeners.length, 1);
  channel.stop();
});
