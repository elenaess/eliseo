import React, {useEffect, useMemo, useState} from 'react';
import {Alert, Linking, type TextProps} from 'react-native';
import {collection, getDocs, limit, query, where} from '@react-native-firebase/firestore';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {segments} from '../services/postLinks';
import {db, auth} from '../services/firebase';
import {Text, ProfileText} from './Typography';
import {usePlums} from './Plums';

import {forgetOnLogout,pool} from '../services/flow';
const schedule=pool(4);
const cache = new Map<string, {until: number; value: Promise<string | undefined>}>();
forgetOnLogout(()=>cache.clear());
function lookup(handle: string) {
  const key = auth.currentUser?.uid + '/' + handle;
  const item = cache.get(key);
  if (item && item.until > Date.now()) return item.value;
  const value = schedule(()=>getDocs(query(collection(db, 'users'), where('username', '==', handle), limit(2))))
    .then((s) =>
      s.docs.length === 1 && s.docs[0].data()?.username === handle ? s.docs[0].id : undefined
    )
    .catch(() => {
      cache.delete(key);
      return undefined;
    });
  if (cache.size >= 300) cache.delete(cache.keys().next().value!);
  cache.set(key, {value, until: Date.now() + 60000});
  return value;
}

export const LinkedText = React.memo(function LinkedText({
  text,
  profile,
  mine,
  style,
  ...props
}: Omit<TextProps, 'children'> & {text: string; profile?: boolean; mine?: boolean}) {
  const p = usePlums(),
    nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const parts = useMemo(() => segments(text), [text]);
  const [users, set] = useState<Map<string, string>>();
  useEffect(() => {
    let active = true;
    const handles = [...new Set(parts.flatMap((x) => (x.handle ? [x.handle] : [])))];
    if (!handles.length) return;
    async function resolve() {
      const result = new Map<string, string>();
      while (active && handles.length) {
        await Promise.all(
          handles.splice(0, 5).map(async (h) => {
            const id = await lookup(h);
            if (id) result.set(h, id);
          })
        );
        if (active) set(new Map(result));
      }
    }
    void resolve();
    return () => {
      active = false;
    };
  }, [parts]);
  const Label = profile ? ProfileText : Text;
  if (parts.length <= 1 && !parts[0]?.url && !parts[0]?.handle)
    return (
      <Label style={style} {...props}>
        {text}
      </Label>
    );
  return (
    <Label style={style} {...props}>
      {parts.map((part, i) => {
        const uid = part.handle && users?.get(part.handle);
        if (!part.url && !uid) return part.text;
        return (
          <Label
            key={i}
            accessibilityRole="link"
            style={{
              color: mine ? '#C6F7FF' : p.light ? '#135F99' : '#94D0FF',
              textDecorationLine: 'underline',
            }}
            onPress={(e) => {
              e.stopPropagation();
              if (uid) nav.navigate('PublicProfile', {uid});
              else if (part.url)
                void Linking.openURL(part.url).catch(() =>
                  Alert.alert('Não foi possível abrir o link.')
                );
            }}
          >
            {part.text}
          </Label>
        );
      })}
    </Label>
  );
});
