import React, {useEffect, useState} from 'react';
import {Pressable, View} from 'react-native';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import {auth, db} from '../services/firebase';
import {
  choiceVoteIntent,
  eventInterestIntent,
  summarizeChoiceVotes,
  type RecoveredRichPost,
} from '../recovered/v36/richFeed';
import {Action, ui, usePlums} from './Plums';
import {Text} from './Typography';

export function Participation({
  post,
  id,
}: {
  post: Extract<RecoveredRichPost, {kind: 'event' | 'poll' | 'quiz'}>;
  id?: string;
  active: boolean;
}) {
  const p = usePlums(),
    uid = auth.currentUser?.uid || '',
    event = post.kind === 'event';
  const [votes, set] = useState<{id: string; optionId: unknown}[]>([]),
    [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [loaded, load] = useState(false);
  useEffect(() => {
    if (!id || !uid) return;
    load(false);
    return onSnapshot(
      collection(db, 'posts', id, event ? 'interests' : 'votes'),
      (snap) => {
        set(snap.docs.map((d) => ({id: d.id, optionId: d.data()?.optionId})));
        load(true);
        warn('');
      },
      () => {
        load(false);
        warn('Não foi possível carregar a participação.');
      }
    );
  }, [id, uid, event]);
  const interested = votes.some((x) => x.id === uid);
  const disabled = !id || !loaded || busy;
  async function submit(option = '') {
    if (disabled || !id || !uid) return;
    wait(true);
    warn('');
    try {
      const intent =
        post.kind === 'event'
          ? eventInterestIntent(id, uid, interested, serverTimestamp())
          : choiceVoteIntent(id, uid, post.choiceOptions, option, serverTimestamp());
      const target = collection(db, 'posts', id, event ? 'interests' : 'votes');
      const ref = doc(target, uid);
      if (intent.operation === 'delete') await deleteDoc(ref);
      else await setDoc(ref, intent.data);
    } catch(e) {
      const failure=e as {code?:string;message?:string};
      const code=failure?.code||'erro-desconhecido';
      console.warn('[Plums Firestore] participação',code,failure?.message||'');
      warn(code.includes('permission-denied')?'Permissão negada pelo Firestore. Publique as regras atualizadas e tente novamente. ('+code+')':'Falha ao salvar participação ('+code+'). Tente novamente.');
    } finally {
      wait(false);
    }
  }
  const {counts, total, selectedOptionId} = summarizeChoiceVotes(
    votes,
    event ? [] : post.choiceOptions,
    uid
  );
  const locked=post.kind==="quiz"&&!!selectedOptionId;
  return (
    <View style={{gap: 8, marginTop: 8}}>
      {post.kind === 'event' ? (
        <Action
          secondary={!interested}
          disabled={disabled}
          label={
            (interested ? '✓ Tenho interesse' : 'Tenho interesse') + (loaded ? ' · ' + votes.length : '')
          }
          onPress={() => submit()}
        />
      ) : (
        <>
          {locked&&<Text style={{color:p.muted}}>Resposta registrada</Text>}
          {post.choiceOptions.map((option) => {
            const selected = option.id === selectedOptionId,
              percentage = total ? Math.round((100 * counts[option.id]) / total) : 0;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{selected, disabled:disabled||locked||selected}}
                disabled={disabled || selected || locked}
                onPress={() => submit(option.id)}
                style={[
                  ui.row,
                  {
                    borderRadius: 15,
                    overflow: 'hidden',
                    padding: 13,
                    borderWidth: 1,
                    borderColor: selected ? p.accent : p.border,
                  },
                ]}
              >
                {!!selectedOptionId && (
                  <View
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: (percentage + '%') as `${number}%`,
                      backgroundColor: p.wash,
                    }}
                  />
                )}
                <Text style={[ui.fill, {color: p.text, fontSize: 16}]}>
                  {selected ? '✓ ' : ''}
                  {option.text}
                </Text>
                {!!selectedOptionId && <Text style={{color: p.text}}>{percentage}%</Text>}
              </Pressable>
            );
          })}
          {loaded && (
            <Text style={{color: p.muted}}>
              {total} {total === 1 ? 'voto' : 'votos'} · Voto vinculado à conta
            </Text>
          )}
        </>
      )}
      {!!error && <Text style={{color: p.danger}}>{error}</Text>}
    </View>
  );
}
