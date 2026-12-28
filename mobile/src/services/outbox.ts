import {auth} from './firebase';
import {commitMessage, type Destination, type MessageReply} from './media';
import {notifyServerMessage, notifyDmMessage} from './push';
import {forgetOnLogout, Lru, sessionGeneration} from './flow';
import type {UploadedFile} from './storage';

// Firestore queues accepted batches offline. Only rejected batches need a manual retry.
// Keep errors scoped to their conversation even when the screen has been closed.
export type Outgoing = {
  uid: string;
  destination: Destination;
  id: string;
  text: string;
  media?: UploadedFile;
  reply?: MessageReply;
};
const failed = new Map<string, Outgoing>();
const committed = new Lru<boolean>(256);
const sending = new Set<string>();
const subscribers = new Set<() => void>();
let version = 0;
function changed() {
  version++;
  subscribers.forEach((cb) => cb());
}
forgetOnLogout(() => {
  failed.clear();
  sending.clear();
  committed.clear();
  changed();
});
export const outboxVersion = () => version;
export function subscribeOutbox(cb: () => void) {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}
export function failedMessages(uid: string, dst: Destination) {
  return Array.from(failed.values()).filter(
    (m) =>
      m.uid === uid &&
      m.destination.conversationId === dst.conversationId &&
      m.destination.channelId === dst.channelId &&
      m.destination.serverId === dst.serverId
  );
}
export function discard(id: string) {
  failed.delete(id);
  changed();
}
export function dispatchMessage(message: Outgoing) {
  const {uid, destination: dst, text, id, media} = message;
  if (committed.get(id) || sending.has(id) || auth.currentUser?.uid !== uid) return;
  const token = sessionGeneration();
  sending.add(id);
  if (failed.delete(id)) changed();
  void commitMessage(dst, uid, id, text, media, message.reply)
    .then(
      () => {
        if (token !== sessionGeneration() || auth.currentUser?.uid !== uid) return;
        committed.set(id, true);
        const {serverId, channelId, conversationId} = dst;
        // A failed push must not retry a successful write.
        void Promise.resolve()
          .then(() =>
            serverId && channelId
              ? notifyServerMessage({serverId, channelId, messageId: id})
              : notifyDmMessage({conversationId, messageId: id})
          )
          .catch(() => {});
      },
      () => {
        if (token !== sessionGeneration() || auth.currentUser?.uid !== uid) return;
        failed.set(id, message);
        changed();
      }
    )
    .finally(() => sending.delete(id));
}
