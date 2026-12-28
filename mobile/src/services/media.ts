import {livePage, type Page} from './pages';
import {Lru, forgetOnLogout} from './flow';
import {readRecoveredRichPost, type RecoveredRichPost} from '../recovered/v36/richFeed';

import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  writeBatch,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import {errorCodes, isErrorWithCode, pick, types} from '@react-native-documents/picker';

import {db, auth} from './firebase';

import type {EliseoUploadFile, UploadedFile} from './storage';

export type EliseoMediaType = 'image';

export type MessageReply = {id: string; senderId: string; text: string};

export type EliseoMediaMessage = {
  reply?: MessageReply;
  pending?: boolean;
  id: string;
  senderId: string;
  text: string;
  createdAt?: any;
  mediaUrl?: string;
  mediaType?: EliseoMediaType;
  mediaKey?: string;
};

export type EliseoMediaPost = {
  id: string;
  authorId: string;
  text: string;
  createdAt?: any;
  repostOf?: string | null;
  repostAuthorId?: string | null;
  imageUrl?: string;
  imageKey?: string;
  richPost?: RecoveredRichPost;
};

export async function pickSingleImage(): Promise<EliseoUploadFile | null> {
  try {
    const result = await pick({
      allowMultiSelection: false,
      type: [types.images],
    });

    const selected = result[0];

    if (!selected) {
      return null;
    }

    return {
      uri: selected.uri,
      name: selected.name || `imagem-${Date.now()}.jpg`,
      type: selected.type || 'image/jpeg',
      size: selected.size ?? null,
    };
  } catch (caught) {
    if (isErrorWithCode(caught) && caught.code === errorCodes.OPERATION_CANCELED) {
      return null;
    }

    throw caught;
  }
}

const previews = new Lru<EliseoMediaPost>(100);
forgetOnLogout(() => previews.clear());
function postKey(id: string) {
  return JSON.stringify([auth.currentUser?.uid, id]);
}
export function rememberPost(post: EliseoMediaPost) {
  previews.set(postKey(post.id), post);
}
export function postPreview(id: string) {
  return previews.get(postKey(id));
}

export function postPages(receive: (page: Page<EliseoMediaPost>) => void, authorId?: string) {
  const posts = collection(db, 'posts');
  const byAuthor = authorId ? query(posts, where('authorId', '==', authorId)) : undefined;
  return livePage({
    source: byAuthor ?? posts,
    fallback: byAuthor,
    size: 50,
    decode: (d) => readPost(d.id, d.data()),
    receive,
  });
}

export async function createPostWithMedia(authorId: string, text: string, media?: UploadedFile | null) {
  const cleanText = text.trim();

  if (!cleanText && !media) {
    return;
  }

  const data: {
    authorId: string;
    text: string;
    repostOf: null;
    repostAuthorId: null;
    createdAt: any;
    imageUrl?: string;
    imageKey?: string;
  } = {
    authorId,
    text: cleanText,
    repostOf: null,
    repostAuthorId: null,
    createdAt: serverTimestamp(),
  };

  if (media) {
    data.imageUrl = media.url;
    data.imageKey = media.key;
  }

  await addDoc(collection(db, 'posts'), data);
}

export type Destination = {
  conversationId: string;
  serverId?: string;
  channelId?: string;
  otherUid?: string;
};
function thread(dst: Destination) {
  return dst.serverId && dst.channelId
    ? collection(db, 'servers', dst.serverId, 'channels', dst.channelId, 'messages')
    : collection(db, 'conversations', dst.conversationId, 'messages');
}
const recent = new Lru<EliseoMediaMessage[]>(8);
forgetOnLogout(() => recent.clear());
function key(uid: string, dst: Destination) {
  return JSON.stringify([uid, dst.serverId, dst.channelId, dst.conversationId]);
}
export function recentMessages(uid: string, dst: Destination) {
  return recent.get(key(uid, dst)) || [];
}
export function chatPages(
  uid: string,
  dst: Destination,
  receive: (page: Page<EliseoMediaMessage>) => void
) {
  const cacheKey = key(uid, dst);
  return livePage<EliseoMediaMessage>({
    source: thread(dst),
    size: 60,
    descending: false,
    decode: (d) => {
      const data = d.data();
      return {
        id: d.id,
        pending: !!d.metadata?.hasPendingWrites,
        senderId: typeof data.senderId === 'string' ? data.senderId : '',
        text: typeof data.text === 'string' ? data.text : '',
        createdAt: data.createdAt ?? null,
        mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : '',
        mediaKey: data.mediaKey,
        mediaType: data.mediaType,
        reply: typeof data.reply?.id === 'string' && typeof data.reply?.senderId === 'string' && typeof data.reply?.text === 'string' ? {id: data.reply.id, senderId: data.reply.senderId, text: data.reply.text.slice(0, 240)} : undefined,
      };
    },
    receive: (page) => {
      if (auth.currentUser?.uid !== uid) return;
      if (page.error && !page.items.length) recent.delete(cacheKey);
      else recent.set(cacheKey, page.items.slice(-60));
      receive(page);
    },
  });
}

export function newMessageId(dst: Destination) {
  return doc(thread(dst)).id;
}
export async function commitMessage(
  dst: Destination,
  senderId: string,
  id: string,
  text: string,
  media?: UploadedFile,
  reply?: MessageReply
) {
  if (auth.currentUser?.uid !== senderId) throw Error('Sessão encerrada.');
  const target = doc(thread(dst), id);
  const batch = writeBatch(db);
  const data = {
    senderId,
    text,
    createdAt: serverTimestamp(),
    ...(reply ? {reply} : {}),
    ...(media ? {mediaUrl: media.url, mediaType: 'image', mediaKey: media.key} : {}),
  };
  if (!dst.channelId) {
    const ref = doc(db, 'conversations', dst.conversationId);
    let peer = dst.otherUid;
    if (!peer) {
      const snap = await getDoc(ref);
      peer = snap.data()?.members?.find((member: string) => member !== senderId);
    }
    if (!peer || peer === senderId || /[./]/.test(peer) || auth.currentUser?.uid !== senderId)
      throw Error('Contato indisponível.');
    batch.update(ref, {
      lastMessage: text || '📷 Foto',
      lastSenderId: senderId,
      lastMessageAt: serverTimestamp(),
      ['unreadCounts.' + senderId]: 0,
      ['unreadCounts.' + peer]: increment(1),
    });
  }
  batch.set(target, data);
  await batch.commit();
  return id;
}

export async function updateProfileAvatar(uid: string, avatarUrl: string) {
  await updateDoc(doc(db, 'users', uid), {
    avatar: avatarUrl,
    updatedAt: serverTimestamp(),
  });
}

function readPost(id: string, data: Record<string, any>): EliseoMediaPost {
  return {
    richPost: readRecoveredRichPost(data),
    id: id,
    authorId: data?.authorId ?? '',
    text: typeof data?.text === 'string' ? data.text : '',
    createdAt: data?.createdAt ?? null,
    repostOf: data?.repostOf ?? null,
    repostAuthorId: data?.repostAuthorId ?? null,
    imageUrl: data?.imageUrl ?? data?.mediaUrl ?? '',
    imageKey: data?.imageKey ?? '',
  };
}
export function listenToPost(id: string, callback: (post: EliseoMediaPost | null) => void) {
  const k = postKey(id);
  function show(post: EliseoMediaPost | null) {
    if (k !== postKey(id)) return;
    if (post) previews.set(k, post);
    else previews.delete(k);
    callback(post);
  }
  return onSnapshot(
    doc(db, 'posts', id),
    (snap) => show(snap.exists() ? readPost(id, snap.data()) : null),
    () => show(null)
  );
}
