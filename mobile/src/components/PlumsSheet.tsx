import {Image} from 'react-native';
import {LogoMark} from './LogoMark';
import {auth, db} from '../services/firebase';
import {doc, getDoc, writeBatch} from '@react-native-firebase/firestore';
import React from 'react';
import {Modal, Animated, Pressable, View, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {X, AtSign, UsersRound, Video, BookOpen, Heart, PenTool} from 'lucide-react-native';
import {Action, ui, usePlums, IconButton} from './Plums';
import {useStill} from './Motion';
import {Text} from './Typography';
import {Group, Row} from './AccountRows';

export function PlumsSheet({
  title,
  close,
  children,
}: React.PropsWithChildren<{title: string; close: () => void}>) {
  const p = usePlums(),
    v = React.useRef(new Animated.Value(0)).current,
    still = useStill(),
    safe = useSafeAreaInsets(),
    {height} = useWindowDimensions();
  const done = React.useRef(close);
  done.current = close;
  const move = React.useCallback(
    (open: boolean) => {
      const end = () => {
        if (!open) done.current();
      };
      if (still) {
        v.setValue(open ? 1 : 0);
        end();
        return;
      }
      Animated.spring(v, {
        toValue: open ? 1 : 0,
        damping: 32,
        stiffness: 490,
        mass: 0.64,
        overshootClamping: true,
        useNativeDriver: true,
        isInteraction: false,
      }).start(({finished}) => {
        if (finished) end();
      });
    },
    [v, still]
  );
  React.useEffect(() => {
    move(true);
  }, [move]);
  return (
    <Modal transparent animationType="none" onRequestClose={() => move(false)} statusBarTranslucent>
      <View style={{flex: 1, justifyContent: 'flex-end'}}>
        <Animated.View style={[StyleSheet.absoluteFill, {opacity: v, backgroundColor: '#0008'}]}>
          <Pressable accessibilityLabel="Fechar" style={ui.fill} onPress={() => move(false)} />
        </Animated.View>
        <Animated.View
          style={{
            maxHeight: height * 0.86,
            paddingBottom: safe.bottom + 16,
            backgroundColor: p.bg,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            transform: [{translateY: v.interpolate({inputRange: [0, 1], outputRange: [height * 0.86, 0]})}],
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 40,
              height: 4,
              borderRadius: 4,
              backgroundColor: p.field,
              marginTop: 10,
            }}
          />
          <View style={[ui.row, ui.pad, {paddingVertical: 10}]}>
            <Text style={[ui.title, ui.fill, {color: p.text}]}>{title}</Text>
            <IconButton icon={X} label="Fechar" onPress={() => move(false)} />
          </View>
          <ScrollView contentContainerStyle={[ui.section, {paddingTop: 4, gap: 18}]}>{children}</ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
export function PlumsAccount({username, name, avatar}: {username: string; name?: string; avatar?: string}) {
  const [broken, fail] = React.useState<string>();
  const [visible, set] = React.useState(false),
    close = React.useCallback(() => set(false), []),
    p = usePlums();
  const [handle, pin] = React.useState(''),
    [error, warn] = React.useState(''),
    [busy, wait] = React.useState(false),
    [ready, loaded] = React.useState(false);
  const uid = auth.currentUser?.uid;
  React.useEffect(() => {
    let alive = true;
    if (ready || (!visible && error)) return;
    loaded(false);
    warn('');
    if (uid)
      getDoc(doc(db, 'plumsIdentity', uid))
        .then((s) => {
          if (!alive) return;
          if (s.exists()) pin(s.data()?.handle || '');
          loaded(true);
        })
        .catch(() => {
          if (alive) warn('Não foi possível consultar a Conta Plums.');
        });
    return () => {
      alive = false;
    };
  }, [uid, visible]);
  function photo(size: number) {
    return (
      <View
        style={[
          ui.center,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#6338C4',
            overflow: 'hidden',
          },
        ]}
      >
        {avatar && broken !== avatar ? (
          <Image
            accessibilityLabel="Foto da Conta Plums"
            source={{uri: avatar}}
            resizeMethod="resize"
            onError={() => fail(avatar)}
            style={{width: size, height: size}}
          />
        ) : (
          <View accessible accessibilityLabel="Foto padrão da Conta Plums">
            <LogoMark size={Math.round(size * 0.69)} />
          </View>
        )}
      </View>
    );
  }
  async function reserve() {
    if (!uid || busy || handle || auth.currentUser?.uid !== uid) return;
    if (!/^[a-z0-9._]{3,32}$/.test(username)) {
      warn('Escolha um @ de 3 a 32 caracteres no perfil.');
      return;
    }
    wait(true);
    warn('');
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'plumsIdentity', uid), {handle: username});
      batch.set(doc(db, 'plumsHandles', username), {uid});
      await batch.commit();
      pin(username);
    } catch {
      warn('Não foi possível reservar. Confira a conexão ou escolha outro @ no perfil.');
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Row
        icon={AtSign}
        leading={photo(36)}
        title="Conta Plums"
        hint={'@' + (handle || username)}
        tap={() => set(true)}
      />
      {visible && (
        <PlumsSheet title="Conta Plums" close={close}>
          <View style={{padding: 21, borderRadius: 26, backgroundColor: p.wash, gap: 6}}>
            <View style={{marginBottom: 8}}>{photo(78)}</View>
            <Text style={[ui.title, {color: p.text}]} selectable>
              @{handle || username}
            </Text>
            <Text style={[ui.body, {color: p.textSoft}]}>{name || 'Identidade Plums'}</Text>
            <Text style={[ui.hint, {color: p.muted}]}>
              {handle
                ? 'Identificador fixo da sua Conta Plums.'
                : 'Ao confirmar, este @ será permanente na Conta Plums, mesmo se você editar o perfil.'}
            </Text>
          </View>
          {!!error && <Text style={{color: p.danger}}>{error}</Text>}
          {ready && !handle && <Action label={'Fixar @' + username} busy={busy} onPress={reserve} />}
          <Group label="NESTA CONTA">
            <Row icon={UsersRound} title="Plums" hint="Comunidades e Pluma" selected />
          </Group>
          <Group label="EM BREVE">
            <Row icon={PenTool} title="Starfruit" hint="Formatação e editorial" />
            <Row icon={Video} title="Clips" hint="Edição de vídeo" />
            <Row icon={Heart} title="Campus" hint="Encontros" />
            <Row icon={BookOpen} title="Alexandria" hint="Biblioteca livre" />
          </Group>
        </PlumsSheet>
      )}
    </>
  );
}
