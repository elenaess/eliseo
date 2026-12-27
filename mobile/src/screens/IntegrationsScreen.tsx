import {Group, Row} from '../components/AccountRows';
import {Header, IconButton} from '../components/Plums';
import {t, useI18nVersion} from '../i18n';
import {usePlums} from '../components/Plums';
import React, {useEffect, useState} from 'react';
import {Linking, ScrollView, StyleSheet, View} from 'react-native';
import {Text} from '../components/Typography';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {ArrowLeft, Check, Music2, Radio} from 'lucide-react-native';
import {NativePressable} from '../components/NativePressable';
import {auth, listenToUserProfile} from '../services/firebase';
import {
  beginSpotifyAuthorization,
  disconnectSpotify,
  handleSpotifyCallback,
  hasLocalMusicAccess,
  MusicProvider,
  openLocalMusicAccessSettings,
  setMusicProvider,
  spotifyConfigured,
} from '../services/music';
import {colors as baseColors, radii} from '../theme';
import type {RootStackParamList} from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Integrations'>;
const options: Array<{value: MusicProvider; title: string; description: string}> = [
  {value: null, title: 'Nenhum', description: 'Não publicar atividade musical.'},
  {value: 'spotify', title: 'Spotify', description: 'Conecte sua conta do Spotify.'},
  {value: 'youtube_music', title: 'YouTube Music', description: 'Lê a sessão de mídia deste Android.'},
  {value: 'qobuz', title: 'Qobuz', description: 'Lê a sessão de mídia deste Android.'},
];

export function IntegrationsScreen({navigation}: Props) {
  useI18nVersion();
  const skin = usePlums();
  const colors = React.useMemo(
    () => ({...baseColors, ...skin, blue: skin.accent, red: skin.danger}),
    [skin]
  );
  const styles = React.useMemo(() => makeStyles(colors), [colors]);

  const uid = auth.currentUser?.uid ?? '';
  const [provider, setProvider] = useState<MusicProvider>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(
    () => (uid ? listenToUserProfile(uid, (p) => setProvider(p?.musicProvider ?? null)) : undefined),
    [uid]
  );
  useEffect(() => {
    const handler = async ({url}: {url: string}) => {
      try {
        if (await handleSpotifyCallback(url)) {
          await setMusicProvider(uid, 'spotify');
          setMessage('Spotify conectado.');
        }
      } catch (caught) {
        setMessage(caught instanceof Error ? caught.message : 'Falha no Spotify.');
      }
    };
    const sub = Linking.addEventListener('url', handler);
    Linking.getInitialURL().then((url) => {
      if (url) void handler({url});
    });
    return () => sub.remove();
  }, [uid]);

  async function choose(next: MusicProvider) {
    if (!uid || busy) return;
    try {
      setBusy(true);
      setMessage('');
      if (next === 'spotify') {
        if (!spotifyConfigured()) throw new Error('O Client ID do Spotify ainda nao foi configurado.');
        await beginSpotifyAuthorization();
        return;
      }
      if (next === 'youtube_music' || next === 'qobuz') {
        if (!(await hasLocalMusicAccess())) {
          setMessage('Ative “Acesso a notificações” para o Plums e volte aqui.');
          await openLocalMusicAccessSettings();
          return;
        }
      }
      if (provider === 'spotify') await disconnectSpotify();
      await setMusicProvider(uid, next);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{flex: 1}}>
      <Header
        title={t('plums.integrations')}
        leading={<IconButton icon={ArrowLeft} label={t('common.back')} onPress={navigation.goBack} />}
      />
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <Group label="Atividade musical">
          {options.map((option) => (
            <Row
              key={option.title}
              title={option.title}
              hint={option.description}
              icon={Music2}
              selected={provider === option.value}
              disabled={busy}
              tap={() => void choose(option.value)}
            />
          ))}
        </Group>
        <Text style={{margin: 14, fontSize: 13, lineHeight: 19, color: skin.muted}}>
          Uma fonte por vez. YouTube Music e Qobuz usam a sessão de mídia do Android.
        </Text>
        {!!message && <Text style={styles.message}>{message}</Text>}
      </ScrollView>
    </View>
  );
}
const makeStyles = (colors: typeof baseColors) =>
  StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.bg},
    content: {padding: 18, paddingTop: 5, paddingBottom: 40},
    header: {flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20},
    back: {width: 42, height: 42},
    backInner: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.panel2,
    },
    title: {color: colors.text, fontSize: 20, fontWeight: '800'},
    subtitle: {marginTop: 3, color: colors.muted, fontSize: 12},
    info: {
      flexDirection: 'row',
      gap: 10,
      padding: 13,
      marginBottom: 14,
      borderRadius: radii.lg,
      backgroundColor: colors.panel2,
    },
    infoText: {flex: 1, color: colors.textSoft, fontSize: 12, lineHeight: 15},
    option: {minHeight: 68, marginBottom: 9},
    optionInner: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingHorizontal: 13,
      borderRadius: radii.lg,
      backgroundColor: colors.panel,
    },
    icon: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      backgroundColor: colors.panel2,
    },
    text: {flex: 1},
    optionTitle: {color: colors.text, fontSize: 13, fontWeight: '800'},
    description: {marginTop: 3, color: colors.muted, fontSize: 12},
    message: {marginTop: 8, color: colors.textSoft, fontSize: 12, textAlign: 'center'},
  });
