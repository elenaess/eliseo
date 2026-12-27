import {Group, Row} from '../components/AccountRows';
import React, {useState} from 'react';
import {Pressable, View, ScrollView} from 'react-native';
import {Text} from '../components/Typography';
import {ArrowLeft, Check, Moon, Sun} from 'lucide-react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {useAppAppearance} from '../context/AppAppearanceContext';
import {Header, IconButton, ui, usePlums} from '../components/Plums';
import {Wordmark} from '../components/LogoMark';
import {t, useI18nVersion} from '../i18n';
export function AppearanceScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Appearance'>) {
  const p = usePlums(),
    {isWhite, setBackground, loading} = useAppAppearance();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  useI18nVersion();
  async function choose(light: boolean) {
    if (busy || loading || light === isWhite) return;
    setBusy(true);
    setError(false);
    try {
      await setBackground(light ? 'white' : 'default');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={ui.fill}>
      <Header
        title={t('appearance.title')}
        leading={<IconButton label={t('common.back')} icon={ArrowLeft} onPress={navigation.goBack} />}
      />
      <ScrollView contentContainerStyle={ui.section}>
        <Group label={t('appearance.title')}>
          {[true, false].map((light) => (
            <Row
              key={String(light)}
              icon={light ? Sun : Moon}
              title={t(light ? 'plums.light' : 'plums.dark')}
              selected={light === isWhite}
              disabled={busy || loading}
              tap={() => choose(light)}
            />
          ))}
        </Group>
        {error && <Text style={{color: p.danger}}>{t('plums.failed')}</Text>}
      </ScrollView>
    </View>
  );
}
