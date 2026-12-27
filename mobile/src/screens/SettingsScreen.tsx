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

function Group({label, children}: React.PropsWithChildren<{label: string}>) {
  const p = usePlums();
  return (
    <View style={{gap: 9}}>
      <Text style={{color: p.muted, fontSize: 14, fontWeight: '700', paddingLeft: 12}}>{label}</Text>
      <View style={{backgroundColor: p.panel, borderRadius: 26, overflow: 'hidden'}}>{children}</View>
    </View>
  );
}
function Row({
  icon: Icon,
  title,
  hint,
  tap,
  value,
  change,
  disabled,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  tap?: () => void;
  value?: boolean;
  change?: (next: boolean) => void;
  disabled?: boolean;
}) {
  const p = usePlums();
  return (
    <Pressable
      disabled={!tap || disabled}
      accessibilityRole={tap ? 'button' : undefined}
      onPress={tap}
      style={({pressed}) => [
        ui.row,
        {
          minHeight: 72,
          gap: 12,
          paddingVertical: 13,
          paddingHorizontal: 16,
          backgroundColor: pressed ? p.wash : p.panel,
        },
      ]}
    >
      <View style={[ui.center, {width: 36, height: 36, borderRadius: 18, backgroundColor: p.panel2}]}>
        <Icon size={19} color={p.textSoft} />
      </View>
      <View style={[ui.fill, {gap: 3}]}>
        <Text style={{fontSize: 16, fontWeight: '700', color: p.text}}>{title}</Text>
        <Text selectable={!tap} style={[ui.hint, {color: p.muted}]}>
          {hint}
        </Text>
      </View>
      {change ? (
        <Switch
          accessibilityLabel={title}
          disabled={disabled}
          value={!!value}
          onValueChange={change}
          trackColor={{false: p.panel3, true: p.accent}}
          thumbColor={value ? p.bg : p.muted}
        />
      ) : tap ? (
        <ChevronRight size={18} color={p.faint} />
      ) : null}
    </Pressable>
  );
}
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
        <Group label="Perfil acadêmico">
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
