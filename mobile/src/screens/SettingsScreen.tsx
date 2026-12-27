import React, {useEffect, useState} from 'react';
import {ScrollView, Switch, View, Pressable} from 'react-native';
import {Text} from '../components/Typography';
import {Header, IconButton, ui, usePlums} from '../components/Plums';
import {getSupportedLanguages, t, useI18nVersion} from '../i18n';
import {
  ArrowLeft,
  AtSign,
  ChevronRight,
  Gauge,
  Globe2,
  KeyRound,
  Radio,
  type LucideIcon,
} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AcademicAccountRows} from '../components/AcademicAccountRows';
import {auth} from '../services/firebase';
import {
  type AppPreferences,
  DEFAULT_APP_PREFERENCES,
  listenToAppPreferences,
  setDataSaver,
  setShowOnlineStatus,
} from '../services/preferences';
import type {RootStackParamList} from '../types/navigation';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {Group,Row} from '../components/AccountRows';
type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({navigation}: Props) {
  const language = useI18nVersion();
  const languageLabel =
    getSupportedLanguages().find((item) => item.code === language)?.label ?? language;
  const insets = useSafeAreaInsets();

  const p = usePlums();

  const uid = auth.currentUser?.uid ?? '';

  const email = auth.currentUser?.email ?? '';

  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_APP_PREFERENCES);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');

  useEffect(() => {
    if (!uid) {
      return;
    }

    return listenToAppPreferences(uid, setPreferences);
  }, [uid]);

  async function changeOnlineStatus(enabled: boolean) {
    if (!uid || saving) {
      return;
    }

    try {
      setSaving(true);
      setError('');

      await setShowOnlineStatus(uid, enabled);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('settings.saveError'));
    } finally {
      setSaving(false);
    }
  }

  async function changeDataSaver(enabled: boolean) {
    if (!uid || saving) {
      return;
    }

    try {
      setSaving(true);
      setError('');

      await setDataSaver(uid, enabled);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('settings.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[ui.fill, {backgroundColor: p.bg}]}>
      <Header
        title={t('settings.title')}
        leading={<IconButton icon={ArrowLeft} label={t('common.back')} onPress={navigation.goBack} />}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 16,
          gap: 23,
          paddingTop: 8,
          paddingBottom: insets.bottom + 34,
        }}
      >
        <Group label={t('settings.account')}>
          <Row icon={AtSign} title={t('settings.email')} hint={email || t('settings.noEmail')} />
          <Row
            icon={KeyRound}
            title={t('settings.changePassword')}
            hint={t('settings.changePasswordHint')}
            disabled={saving || !email}
            tap={() => navigation.navigate('PasswordReset', {authenticated: true})}
          />
        </Group>
        <Group label="PERFIL ACADÊMICO">
          <AcademicAccountRows />
        </Group>
        <Group label={t('settings.privacyPresence')}>
          <Row
            icon={Radio}
            title={t('settings.showOnline')}
            hint={t('settings.showOnlineHint')}
            value={preferences.settings.showOnlineStatus}
            disabled={saving}
            change={changeOnlineStatus}
          />
        </Group>
        <Group label={t('settings.application')}>
          <Row
            icon={Globe2}
            title={t('settings.language')}
            hint={languageLabel}
            tap={() => navigation.navigate('Language')}
          />
          <Row
            icon={Gauge}
            title={t('settings.dataSaver')}
            hint={t('settings.dataSaverHint')}
            value={preferences.settings.dataSaver}
            disabled={saving}
            change={changeDataSaver}
          />
        </Group>
      </ScrollView>
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={[ui.body, {color: p.danger, padding: 16}]}>
          {error}
        </Text>
      )}
    </View>
  );
}
