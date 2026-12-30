import {decodeChanges, forgetOnLogout, Lru, pool, sessionGeneration} from './flow';
import {livePage, type Page} from './pages';
import {getAuth} from '@react-native-firebase/auth';

import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

export const auth = getAuth();

export const db = getFirestore();

/* =========================================================
   USUÁRIOS
   ========================================================= */

export type EliseoUser = {
  uid: string;
  email: string;
  username: string;
  avatar?: string;
  socialName?: string;
  followersCount?: number;
  followingCount?: number;
  bio?: string;
  banner?: string;
  course?: string;
  institutionalEmail?: string;
  institutionDomain?: string;
  institutionName?: string;
  institutionTag?: string;
  status?: 'online' | 'busy' | 'offline';
  musicProvider?: 'spotify' | 'youtube_music' | 'qobuz' | null;
  musicActivity?: import('./music').MusicActivity | null;
};

export async function ensureUserProfile(uid: string, email: string) {
  const userRef = doc(db, 'users', uid);

  const snapshot = await getDoc(userRef);

  if (snapshot.exists()) {
    return;
  }

  const username = email.split('@')[0].toLowerCase();

  await setDoc(userRef, {
    email,
    username,
    avatar: '',
    bio: '',

    createdAt: serverTimestamp(),
  });
}

export async function getUserById(uid: string): Promise<EliseoUser | null> {
  const snapshot = await getDoc(doc(db, 'users', uid));

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  return {
    uid: snapshot.id,

    email: data?.email ?? '',

    username: typeof data?.username === 'string' ? data.username : '',

    avatar: typeof data?.avatar === 'string' ? data.avatar : '',

    socialName: typeof data?.socialName === 'string' ? data.socialName : '',
        followersCount: Number.isFinite(data?.followersCount) ? Math.max(0, data.followersCount) : 0,
        followingCount: Number.isFinite(data?.followingCount) ? Math.max(0, data.followingCount) : 0,
    followersCount: Number.isFinite(data?.followersCount) ? Math.max(0, data.followersCount) : 0,
    followingCount: Number.isFinite(data?.followingCount) ? Math.max(0, data.followingCount) : 0,
    bio: typeof data?.bio === 'string' ? data.bio : '',

    status:
      data?.status === 'online' || data?.status === 'busy' || data?.status === 'offline'
        ? data.status
        : 'offline',

    musicProvider:
      data?.musicProvider === 'spotify' ||
      data?.musicProvider === 'youtube_music' ||
      data?.musicProvider === 'qobuz'
        ? data.musicProvider
        : null,

    musicActivity: data?.musicActivity ?? null,

    banner: data?.banner ?? '',

    course: data?.course ?? '',

    institutionalEmail: data?.institutionalEmail ?? '',

    institutionDomain: data?.institutionDomain ?? '',

    institutionName: data?.institutionName ?? '',

    institutionTag: typeof data?.institutionTag === 'string' ? data.institutionTag : '',
  };
}

// UI-only identity cache. Sensitive actions (PIX, settings) still read fresh data.
const identityCache = new Lru<{user: EliseoUser; until: number}>(256);
const inFlight = new Map<string, Promise<EliseoUser | null>>();
const fetchIdentity = pool(5);
forgetOnLogout(() => {
  identityCache.clear();
  inFlight.clear();
});
const identityKey = (id: string) => JSON.stringify([auth.currentUser?.uid, id]);
export function peekPerson(uid: string) {
  return identityCache.get(identityKey(uid))?.user;
}
export function resolvePerson(uid: string) {
  if (!uid || uid.includes('/') || !auth.currentUser) return Promise.resolve(null);
  const k = identityKey(uid),
    hit = identityCache.get(k);
  if (hit && hit.until > Date.now()) return Promise.resolve(hit.user);
  const active = inFlight.get(k);
  if (active) return active;
  const generation = sessionGeneration();
  const request = fetchIdentity(() => getUserById(uid))
    .then((person) => {
      if (generation !== sessionGeneration()) return null;
      if (person) identityCache.set(k, {user: person, until: Date.now() + 60000});
      else identityCache.delete(k);
      return person;
    })
    .finally(() => {
      if (inFlight.get(k) === request) inFlight.delete(k);
    });
  inFlight.set(k, request);
  return request;
}

export function listenToUserProfile(uid: string, callback: (profile: EliseoUser | null) => void) {
  return onSnapshot(
    doc(db, 'users', uid),

    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }

      const data = snapshot.data();

      const person: EliseoUser = {
        uid: snapshot.id,

        email: data?.email ?? '',

        username: typeof data?.username === 'string' ? data.username : '',

        avatar: typeof data?.avatar === 'string' ? data.avatar : '',

        socialName: typeof data?.socialName === 'string' ? data.socialName : '',
        bio: typeof data?.bio === 'string' ? data.bio : '',

        status:
          data?.status === 'online' || data?.status === 'busy' || data?.status === 'offline'
            ? data.status
            : 'offline',

        musicProvider:
          data?.musicProvider === 'spotify' ||
          data?.musicProvider === 'youtube_music' ||
          data?.musicProvider === 'qobuz'
            ? data.musicProvider
            : null,

        musicActivity: data?.musicActivity ?? null,

        banner: data?.banner ?? '',

        course: data?.course ?? '',

        institutionalEmail: data?.institutionalEmail ?? '',

        institutionDomain: data?.institutionDomain ?? '',

        institutionName: data?.institutionName ?? '',

        institutionTag: typeof data?.institutionTag === 'string' ? data.institutionTag : '',
      };
      identityCache.set(identityKey(uid), {user: person, until: Date.now() + 60000});
      callback(person);
    },
    (error) => {
      console.warn('[Plums Firestore] listenToUserProfile', 'code' in error ? error.code : error.message);
      callback(null);
    }
  );
}

export async function searchUsers(search: string, currentUid: string): Promise<EliseoUser[]> {
  const normalized = search.trim().replace(/^@/, '').toLowerCase();

  if (!normalized) {
    return [];
  }

  const snapshot = await getDocs(
    query(
      collection(db, 'users'),

      where('username', '>=', normalized),

      where('username', '<=', normalized + '\uf8ff')
    )
  );

  return snapshot.docs
    .filter((userDoc) => userDoc.id !== currentUid)
    .map((userDoc) => {
      const data = userDoc.data();

      return {
        uid: userDoc.id,

        email: data?.email ?? '',

        username: typeof data?.username === 'string' ? data.username : '',

        avatar: typeof data?.avatar === 'string' ? data.avatar : '',

        socialName: typeof data?.socialName === 'string' ? data.socialName : '',
        bio: typeof data?.bio === 'string' ? data.bio : '',

        status:
          data?.status === 'online' || data?.status === 'busy' || data?.status === 'offline'
            ? data.status
            : 'offline',

        musicProvider:
          data?.musicProvider === 'spotify' ||
          data?.musicProvider === 'youtube_music' ||
          data?.musicProvider === 'qobuz'
            ? data.musicProvider
            : null,

        musicActivity: data?.musicActivity ?? null,

        banner: data?.banner ?? '',

        course: data?.course ?? '',

        institutionalEmail: data?.institutionalEmail ?? '',

        institutionDomain: data?.institutionDomain ?? '',

        institutionName: data?.institutionName ?? '',

        institutionTag: typeof data?.institutionTag === 'string' ? data.institutionTag : '',
      };
    });
}

export async function updateUserProfile(uid: string, username: string, bio: string, socialName?: string) {
  const normalizedUsername = username.trim().toLowerCase();

  if (normalizedUsername.length < 3) {
    throw new Error('O username precisa ter pelo menos 3 caracteres.');
  }

  if (!/^[a-z0-9._]+$/.test(normalizedUsername)) {
    throw new Error('Use apenas letras, números, ponto e underline.');
  }

  const snapshot = await getDocs(
    query(
      collection(db, 'users'),

      where('username', '==', normalizedUsername)
    )
  );

  const usernameTaken = snapshot.docs.some((userDoc) => userDoc.id !== uid);

  if (usernameTaken) {
    throw new Error('Esse username já está em uso.');
  }

  await updateDoc(
    doc(db, 'users', uid),

    {
      username: normalizedUsername,

      ...(socialName !== undefined ? {socialName: socialName.trim().slice(0, 60)} : {}),
      bio: bio.trim(),

      updatedAt: serverTimestamp(),
    }
  );
}

export async function updateAcademicProfile(
  uid: string,
  values: {
    course?: string;
    institutionalEmail?: string;
    institutionDomain?: string;
    institutionName?: string;
    institutionTag?: string;
  }
) {
  const update: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (values.course !== undefined) {
    update.course = values.course.trim().slice(0, 80);
  }

  for (const key of [
    'institutionalEmail',
    'institutionDomain',
    'institutionName',
    'institutionTag',
  ] as const) {
    if (values[key] !== undefined) {
      update[key] = values[key]?.trim() ?? '';
    }
  }

  await updateDoc(doc(db, 'users', uid), update);
}

export async function updateUserBanner(uid: string, bannerUrl: string) {
  await updateDoc(doc(db, 'users', uid), {
    banner: bannerUrl,
    updatedAt: serverTimestamp(),
  });
}

export async function updateUserStatus(uid: string, status: 'online' | 'busy' | 'offline') {
  const safe = status === 'online' || status === 'busy' || status === 'offline' ? status : 'offline';

  await updateDoc(doc(db, 'users', uid), {
    status: safe,
    updatedAt: serverTimestamp(),
  });
}

/* =========================================================
   DMs
   ========================================================= */

export type FirestoreMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt: any;
};

export type ConversationListItem = {
  id: string;

  otherUser: EliseoUser;

  lastMessage: string;

  lastMessageAt: any;

  unread: number;
};

const pendingDM = new Map<string, Promise<string>>();
forgetOnLogout(() => pendingDM.clear());
export async function getOrCreateConversation(me: string, peer: string) {
  if (!me || !peer || me === peer || peer.includes('/')) throw new Error('Contato inválido.');
  const key = JSON.stringify([me, peer]);
  const active = pendingDM.get(key);
  if (active) return active;
  const task = openDM(me, peer).finally(() => {
    if (pendingDM.get(key) === task) pendingDM.delete(key);
  });
  pendingDM.set(key, task);
  return task;
}
async function openDM(currentUid: string, otherUid: string): Promise<string> {
  const conversationsRef = collection(db, 'conversations');

  const snapshot = await getDocs(
    query(
      conversationsRef,

      where('members', 'array-contains', currentUid)
    )
  );

  for (const conversationDoc of snapshot.docs) {
    const data = conversationDoc.data();

    const members: string[] = data?.members ?? [];

    if (Array.isArray(members) && members.length === 2 && members.includes(otherUid)) {
      return conversationDoc.id;
    }
  }

  if (auth.currentUser?.uid !== currentUid) throw new Error('Sessão alterada.');
  const newConversation = await addDoc(
    conversationsRef,

    {
      members: [currentUid, otherUid],

      lastMessage: '',

      lastSenderId: '',

      lastMessageAt: serverTimestamp(),

      unreadCounts: {
        [currentUid]: 0,

        [otherUid]: 0,
      },

      createdAt: serverTimestamp(),
    }
  );

  return newConversation.id;
}

function preview(id: string, data: Record<string, any>, uid: string): ConversationListItem | null {
  const peer =
    Array.isArray(data.members) &&
    data.members.find((v: unknown) => typeof v === 'string' && v !== uid && v && !v.includes('/'));
  if (!peer) return null;
  return {
    id,
    otherUser: peekPerson(peer) ?? {uid: peer, username: 'Contato', email: ''},
    lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : '',
    lastMessageAt: data.lastMessageAt?.toDate ? data.lastMessageAt : null,
    unread: typeof data.unreadCounts?.[uid] === 'number' ? data.unreadCounts[uid] : 0,
  };
}
export function conversationPages(
  uid: string,
  receive: (page: Page<ConversationListItem>) => void,
  all = false
) {
  const source = query(collection(db, 'conversations'), where('members', 'array-contains', uid));
  let alive = true,
    rows: ConversationListItem[] = [],
    current: Page<ConversationListItem> = {items: [], more: false, loading: false};
  let scheduled = false;
  const resolved = new Lru<EliseoUser>(256);
  const pending = new Set<string>();
  function send() {
    if (!alive || uid !== auth.currentUser?.uid) return;
    receive({...current, items: rows});
  }
  function publish(page: Page<ConversationListItem>) {
    if (!alive || uid !== auth.currentUser?.uid) return;
    current = page;
    rows = page.items.map((item) => {
      const peer = item.otherUser.uid;
      const known = peekPerson(peer) ?? resolved.get(peer);
      if (
        !pending.has(peer) &&
        (!known || (identityCache.get(identityKey(peer))?.until ?? 0) <= Date.now())
      ) {
        pending.add(peer);
        void resolvePerson(peer)
          .then((person) => {
            if (!alive || !person || uid !== auth.currentUser?.uid) return;
            resolved.set(peer, person);
            if (!scheduled) {
              scheduled = true;
              Promise.resolve().then(() => {
                scheduled = false;
                if (!alive) return;
                let changed = false;
                rows = rows.map((row) => {
                  const user = peekPerson(row.otherUser.uid) ?? resolved.get(row.otherUser.uid);
                  if (!user || user === row.otherUser) return row;
                  changed = true;
                  return {...row, otherUser: user};
                });
                if (changed) send();
              });
            }
          })
          .catch(() => {})
          .finally(() => pending.delete(peer));
      }
      return known && known !== item.otherUser ? {...item, otherUser: known} : item;
    });
    send();
  }
  if (all) {
    // Notification centre must still include older conversations with unread messages.
    let previous: Array<{id: string; item: ConversationListItem | null}> = [];
    const stop = onSnapshot(
      source,
      (snap) => {
        previous = decodeChanges(
          previous,
          snap.docs,
          new Set(snap.docChanges().map((c) => c.doc.id)),
          (d) => ({id: d.id, item: preview(d.id, d.data(), uid)})
        );
        publish({
          items: previous.flatMap((r) => (r.item?.unread ? [r.item] : [])),
          loading: false,
          more: false,
        });
      },
      () => publish({items: [], loading: false, more: false, error: true})
    );
    return {
      stop: () => {
        alive = false;
        stop();
      },
      more: () => {},
      active: (_enabled: boolean) => {},
    };
  }
  const handle = livePage({
    source,
    fallback: source,
    size: 40,
    timestamp: 'lastMessageAt',
    decode: (d) =>
      preview(d.id, d.data(), uid) ?? {
        id: d.id,
        lastMessageAt: null,
        lastMessage: '',
        unread: 0,
        otherUser: {uid: '', username: '', email: ''},
      },
    receive: (page) => publish({...page, items: page.items.filter((x) => x.otherUser.uid)}),
  });
  return {
    stop: () => {
      alive = false;
      handle.stop();
    },
    more: handle.more,
    active: handle.active,
  };
}
export function listenToUserConversations(
  uid: string,
  callback: (rows: ConversationListItem[]) => void,
  failed?: () => void
) {
  return conversationPages(uid, (p) => (p.error ? failed?.() : callback(p.items)), true).stop;
}

export async function markConversationRead(conversationId: string, uid: string) {
  const unreadField = `unreadCounts.${uid}`;

  await updateDoc(
    doc(db, 'conversations', conversationId),

    {
      [unreadField]: 0,
    }
  );
}

export function listenToMessages(conversationId: string, callback: (messages: FirestoreMessage[]) => void) {
  const messagesQuery = query(
    collection(db, 'conversations', conversationId, 'messages'),

    orderBy('createdAt', 'asc')
  );

  return onSnapshot(
    messagesQuery,

    (snapshot) => {
      const messages = snapshot.docs.map((messageDoc) => {
        const data = messageDoc.data();

        return {
          id: messageDoc.id,

          senderId: data?.senderId ?? '',

          text: data?.text ?? '',

          createdAt: data?.createdAt ?? null,
        };
      });

      callback(messages);
    }
  );
}

export async function sendFirestoreMessage(conversationId: string, senderId: string, text: string) {
  const cleanText = text.trim();
  if (!cleanText) return;
  if (!conversationId || !senderId || auth.currentUser?.uid !== senderId) {
    throw new Error('Sessão inválida. Entre novamente e tente enviar.');
  }

  const conversationRef = doc(db, 'conversations', conversationId);
  const conversationSnapshot = await getDoc(conversationRef);
  if (!conversationSnapshot.exists()) throw new Error('Conversa não encontrada.');

  const members: string[] = conversationSnapshot.data()?.members ?? [];
  const receiverId = members.find((uid) => uid !== senderId);
  if (members.length !== 2 || !members.includes(senderId) || !receiverId || receiverId.includes('/')) {
    throw new Error('Você não participa desta conversa.');
  }

  const messageRef = doc(collection(db, 'conversations', conversationId, 'messages'));
  const batch = writeBatch(db);
  batch.set(messageRef, {
    senderId,
    text: cleanText,
    createdAt: serverTimestamp(),
  });
  batch.update(conversationRef, {
    lastMessage: cleanText,
    lastSenderId: senderId,
    lastMessageAt: serverTimestamp(),
    ['unreadCounts.' + senderId]: 0,
    ['unreadCounts.' + receiverId]: increment(1),
  });
  await batch.commit();
  return messageRef.id;
}

/* =========================================================
   SERVIDORES
   ========================================================= */

export type EliseoServer = {
  id: string;
  name: string;
  ownerId: string;
  members: string[];

  photo?: string;
  banner?: string;

  createdAt?: any;
};

function mapServer(snapshot: any): EliseoServer {
  const data = snapshot.data();

  return {
    id: snapshot.id,

    name: data?.name ?? 'Servidor',

    ownerId: data?.ownerId ?? '',

    members: data?.members ?? [],

    photo: data?.photo ?? '',

    banner: data?.banner ?? '',

    createdAt: data?.createdAt ?? null,
  };
}

export async function createServer(ownerId: string, name: string) {
  const cleanName = name.trim();

  if (cleanName.length < 2) {
    throw new Error('Digite um nome para o servidor.');
  }

  if (cleanName.length > 40) {
    throw new Error('O nome pode ter no máximo 40 caracteres.');
  }

  if (!ownerId || auth.currentUser?.uid !== ownerId) {
    throw new Error('Sessão inválida. Entre novamente e tente criar o servidor.');
  }

  const serverRef = doc(collection(db, 'servers'));
  const channelRef = doc(collection(db, 'servers', serverRef.id, 'channels'));
  const batch = writeBatch(db);

  batch.set(serverRef, {
    name: cleanName,
    ownerId,
    members: [ownerId],
    photo: '',
    banner: '',
    createdAt: serverTimestamp(),
  });

  batch.set(channelRef, {
    name: 'geral',
    createdBy: ownerId,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return serverRef.id;
}

export function listenToUserServers(uid: string, callback: (servers: EliseoServer[]) => void) {
  let previous: EliseoServer[] = [];
  return onSnapshot(
    query(
      collection(db, 'servers'),

      where('members', 'array-contains', uid)
    ),

    (snapshot) => {
      previous = decodeChanges(
        previous,
        snapshot.docs,
        new Set(snapshot.docChanges().map((change) => change.doc.id)),
        mapServer
      );
      const servers = previous.slice();
      servers.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() ?? 0;

        const bTime = b.createdAt?.toMillis?.() ?? 0;

        return bTime - aTime;
      });

      callback(servers);
    },
    (error) => {
      console.warn('[Plums Firestore] listenToUserServers', 'code' in error ? error.code : error.message);
      callback([]);
    }
  );
}

export function listenToServer(serverId: string, callback: (server: EliseoServer | null) => void) {
  return onSnapshot(
    doc(db, 'servers', serverId),

    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }

      callback(mapServer(snapshot));
    }
  );
}

export async function joinServerById(serverId: string, uid: string) {
  const cleanId = serverId.trim();

  if (!cleanId) {
    throw new Error('Digite o ID do servidor.');
  }

  const serverRef = doc(db, 'servers', cleanId);

  const snapshot = await getDoc(serverRef);

  if (!snapshot.exists()) {
    throw new Error('Servidor não encontrado.');
  }

  await updateDoc(
    serverRef,

    {
      members: arrayUnion(uid),
    }
  );

  return mapServer(snapshot);
}

export async function updateServerSettings(
  serverId: string,
  uid: string,
  settings: {
    name?: string;
    photo?: string;
    banner?: string;
  }
) {
  const serverRef = doc(db, 'servers', serverId);
  const snapshot = await getDoc(serverRef);

  if (!snapshot.exists()) {
    throw new Error('Servidor não encontrado.');
  }
  if (snapshot.data()?.ownerId !== uid) {
    throw new Error('Somente o dono pode alterar o servidor.');
  }

  await updateDoc(serverRef, settings);
}

/* =========================================================
   CANAIS
   ========================================================= */

export type EliseoChannel = {
  type?: 'text' | 'voice';
  id: string;
  name: string;
  createdBy: string;
  createdAt?: any;
};

export function listenToServerChannels(serverId: string, callback: (channels: EliseoChannel[]) => void) {
  let previous: EliseoChannel[] = [];
  return onSnapshot(
    query(
      collection(db, 'servers', serverId, 'channels'),

      orderBy('createdAt', 'asc')
    ),

    (snapshot) => {
      previous = decodeChanges(
        previous,
        snapshot.docs,
        new Set(snapshot.docChanges().map((change) => change.doc.id)),
        (channel) => {
          const data = channel.data();

          return {
            id: channel.id,
            type: data?.type === 'voice' ? ('voice' as const) : ('text' as const),

            name: data?.name ?? 'canal',

            createdBy: data?.createdBy ?? '',

            createdAt: data?.createdAt ?? null,
          };
        }
      );

      callback(previous);
    }
  );
}

export async function createServerChannel(
  serverId: string,
  uid: string,
  name: string,
  type: 'text' | 'voice' = 'text'
) {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error('Digite o nome do canal.');
  }

  if (cleanName.length > 30) {
    throw new Error('O nome do canal pode ter no máximo 30 caracteres.');
  }

  const serverRef = doc(db, 'servers', serverId);

  const snapshot = await getDoc(serverRef);

  if (!snapshot.exists()) {
    throw new Error('Servidor não encontrado.');
  }

  if (snapshot.data()?.ownerId !== uid) {
    throw new Error('Somente o dono pode criar canais.');
  }

  const channelRef = await addDoc(
    collection(db, 'servers', serverId, 'channels'),

    {
      name: cleanName,
      ...(type === 'voice' ? {type} : {}),
      createdBy: uid,

      createdAt: serverTimestamp(),
    }
  );

  return channelRef.id;
}

/* =========================================================
   MENSAGENS DOS CANAIS
   ========================================================= */

export type EliseoChannelMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt?: any;
};

export function listenToChannelMessages(
  serverId: string,
  channelId: string,
  callback: (messages: EliseoChannelMessage[]) => void
) {
  return onSnapshot(
    query(
      collection(db, 'servers', serverId, 'channels', channelId, 'messages'),

      orderBy('createdAt', 'asc')
    ),

    (snapshot) => {
      const messages = snapshot.docs.map((message) => {
        const data = message.data();

        return {
          id: message.id,

          senderId: data?.senderId ?? '',

          text: data?.text ?? '',

          createdAt: data?.createdAt ?? null,
        };
      });

      callback(messages);
    }
  );
}

export async function sendChannelMessage(serverId: string, channelId: string, uid: string, text: string) {
  const cleanText = text.trim();

  if (!cleanText) {
    return;
  }

  const messageRef = await addDoc(
    collection(db, 'servers', serverId, 'channels', channelId, 'messages'),

    {
      senderId: uid,

      text: cleanText,

      createdAt: serverTimestamp(),
    }
  );

  return messageRef.id;
}
