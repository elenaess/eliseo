import {readRecoveredRichPost, type RecoveredRichPost} from '../recovered/v36/richFeed';

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from '@react-native-firebase/firestore';

import {db} from './firebase';

/* =========================================================
   TIPOS
   ========================================================= */

export type EliseoPost = {
  id: string;
  authorId: string;
  text: string;
  createdAt: any;

  repostOf?: string | null;
  repostAuthorId?: string | null;

  imageUrl?: string;
  richPost?: RecoveredRichPost;
};

export type EliseoComment = {
  id: string;
  authorId: string;
  text: string;
  createdAt: any;
};

/* =========================================================
   POSTS
   ========================================================= */

export async function createPost(
  authorId: string,
  text: string,
) {
  const cleanText =
    text.trim();

  if (!cleanText) {
    return;
  }

  if (
    cleanText.length > 500
  ) {
    throw new Error(
      'A publicação pode ter no máximo 500 caracteres.',
    );
  }

  await addDoc(
    collection(
      db,
      'posts',
    ),
    {
      authorId,

      text:
        cleanText,

      repostOf:
        null,

      repostAuthorId:
        null,

      createdAt:
        serverTimestamp(),
    },
  );
}

export function listenToPosts(
  callback: (
    posts: EliseoPost[],
  ) => void,
) {
  const postsQuery =
    query(
      collection(
        db,
        'posts',
      ),

      orderBy(
        'createdAt',
        'desc',
      ),
    );

  return onSnapshot(
    postsQuery,

    snapshot => {
      const posts =
        snapshot.docs.map(
          postDoc => {
            const data =
              postDoc.data();

            return {
              richPost: readRecoveredRichPost(data),
              id:
                postDoc.id,

              authorId:
                data?.authorId ??
                '',

              text:
                data?.text ??
                '',

              createdAt:
                data?.createdAt ??
                null,

              repostOf:
                data?.repostOf ??
                null,

              repostAuthorId:
                data?.repostAuthorId ??
                null,

              imageUrl:
                data?.imageUrl ??
                data?.mediaUrl ??
                '',
            };
          },
        );

      callback(posts);
    },
    error => {
      console.warn('[Plums Firestore] listenToPosts', 'code' in error ? error.code : error.message);
      callback([]);
    },
  );
}

/* =========================================================
   EXCLUIR
   ========================================================= */

export async function deletePost(
  postId: string,
  currentUid: string,
) {
  const postRef =
    doc(
      db,
      'posts',
      postId,
    );

  const snapshot =
    await getDoc(
      postRef,
    );

  if (
    !snapshot.exists()
  ) {
    return;
  }

  if (
    snapshot.data()
      ?.authorId !==
    currentUid
  ) {
    throw new Error(
      'Você não pode excluir essa publicação.',
    );
  }

  await deleteDoc(
    postRef,
  );
}

/* =========================================================
   REPOST
   ========================================================= */

export async function repostPost(
  post: EliseoPost,
  currentUid: string,
) {
  // The old repost payload drops event/opportunity metadata. Leave these disabled
  // until the v36 repost and server rule behavior are recovered.
  if (post.richPost) throw new Error('Republicação desse tipo de publicação ainda indisponível.');
  await addDoc(
    collection(
      db,
      'posts',
    ),

    {
      authorId:
        currentUid,

      text:
        post.text,

      ...(post.imageUrl ? {imageUrl: post.imageUrl} : {}),

      repostOf:
        post.repostOf ||
        post.id,

      repostAuthorId:
        post.repostAuthorId ||
        post.authorId,

      createdAt:
        serverTimestamp(),
    },
  );
}

export function listenToRepostCount(
  originalPostId: string,
  callback: (
    count: number,
  ) => void,
) {
  return onSnapshot(
    query(
      collection(
        db,
        'posts',
      ),

      where(
        'repostOf',
        '==',
        originalPostId,
      ),
    ),

    snapshot => {
      callback(
        snapshot.size,
      );
    },
    error => {
      console.warn('[Plums Firestore] listenToRepostCount', 'code' in error ? error.code : error.message);
      callback(0);
    },
  );
}

/* =========================================================
   CURTIDAS
   ========================================================= */

export async function togglePostLike(
  postId: string,
  uid: string,
) {
  const likeRef =
    doc(
      db,
      'posts',
      postId,
      'likes',
      uid,
    );

  const snapshot =
    await getDoc(
      likeRef,
    );

  if (
    snapshot.exists()
  ) {
    await deleteDoc(
      likeRef,
    );

    return;
  }

  await setDoc(
    likeRef,

    {
      uid,

      createdAt:
        serverTimestamp(),
    },
  );
}

function watchLikes(
  postId: string,
  currentUid: string,
  callback: (
    count: number,
    likedByMe: boolean,
  ) => void,
) {
  return onSnapshot(
    collection(
      db,
      'posts',
      postId,
      'likes',
    ),

    snapshot => {
      const likedByMe =
        snapshot.docs.some(
          likeDoc =>
            likeDoc.id ===
            currentUid,
        );

      callback(
        snapshot.size,
        likedByMe,
      );
    },
    error => {
      console.warn('[Plums Firestore] listenToPostLikes', 'code' in error ? error.code : error.message);
      callback(0, false);
    },
  );
}

/* =========================================================
   COMENTÁRIOS
   ========================================================= */

export async function createComment(
  postId: string,
  authorId: string,
  text: string,
) {
  const cleanText =
    text.trim();

  if (!cleanText) {
    return;
  }

  await addDoc(
    collection(
      db,
      'posts',
      postId,
      'comments',
    ),

    {
      authorId,

      text:
        cleanText,

      createdAt:
        serverTimestamp(),
    },
  );
}

function watchComments(
  postId: string,
  callback: (
    comments:
      EliseoComment[],
  ) => void,
) {
  return onSnapshot(
    query(
      collection(
        db,
        'posts',
        postId,
        'comments',
      ),

      orderBy(
        'createdAt',
        'asc',
      ),
    ),

    snapshot => {
      const comments =
        snapshot.docs.map(
          commentDoc => {
            const data =
              commentDoc.data();

            return {
              id:
                commentDoc.id,

              authorId:
                data?.authorId ??
                '',

              text:
                data?.text ??
                '',

              createdAt:
                data?.createdAt ??
                null,
            };
          },
        );

      callback(
        comments,
      );
    },
    error => {
      console.warn('[Plums Firestore] listenToComments', 'code' in error ? error.code : error.message);
      callback([]);
    },
  );
}

export async function deleteComment(
  postId: string,
  commentId: string,
  currentUid: string,
) {
  const commentRef =
    doc(
      db,
      'posts',
      postId,
      'comments',
      commentId,
    );

  const snapshot =
    await getDoc(
      commentRef,
    );

  if (
    !snapshot.exists()
  ) {
    return;
  }

  if (
    snapshot.data()
      ?.authorId !==
    currentUid
  ) {
    throw new Error(
      'Você não pode excluir esse comentário.',
    );
  }

  await deleteDoc(
    commentRef,
  );
}

// Share the same Firestore listener between ranking, cards and open threads.
function share<T extends unknown[]>(){
  type Notify=(...values:T)=>void;
  type Entry={listeners:Set<Notify>;latest?:T;stop:()=>void};
  const entries=new Map<string,Entry>();
  return (key:string,subscribe:(notify:Notify)=>()=>void,callback:Notify)=>{
    let current=entries.get(key);
    if(!current){
      const entry:Entry={listeners:new Set(),stop:()=>{}};
      entry.stop=subscribe((...values)=>{
        entry.latest=values;
        entry.listeners.forEach(listener=>listener(...values));
      });
      entries.set(key,entry);
      current=entry;
    }
    const active=current;
    const listener:Notify=(...values)=>callback(...values);
    active.listeners.add(listener);
    if(active.latest)listener(...active.latest);
    return ()=>{
      if(active.listeners.delete(listener)&&!active.listeners.size){
        entries.delete(key);active.stop();
      }
    };
  }
}
const likes=share<[number,boolean]>(),comments=share<[EliseoComment[]]>();
export function listenToPostLikes(postId:string,uid:string,callback:(n:number,mine:boolean)=>void){
  return likes(JSON.stringify([uid,postId]),notify=>watchLikes(postId,uid,notify),callback);
}
export function listenToComments(postId:string,callback:(items:EliseoComment[])=>void){
  return comments(postId,notify=>watchComments(postId,notify),callback);
}
