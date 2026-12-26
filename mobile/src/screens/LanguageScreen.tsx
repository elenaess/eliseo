import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Text} from '../components/Typography';
import {ArrowLeft, Check} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {NativePressable} from '../components/NativePressable';
import {useAppAppearance} from '../context/AppAppearanceContext';
import {LANGUAGE_OPTIONS, setLanguage, t, useI18nVersion} from '../i18n';
import type {RootStackParamList} from '../types/navigation';

export function LanguageScreen({navigation}: NativeStackScreenProps<RootStackParamList, 'Language'>) {
  const insets = useSafeAreaInsets();
  const {palette} = useAppAppearance();
  const current = useI18nVersion();
  const [error, setError] = useState(false);
  return <ScrollView style={{flex: 1, backgroundColor: palette.bg}}
    contentContainerStyle={[styles.content, {paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24}]}>
    <NativePressable onPress={() => navigation.goBack()} style={styles.back}>
      <ArrowLeft size={24} color={palette.text} />
      <Text style={{color: palette.text}}>{t('common.back')}</Text>
    </NativePressable>
    <Text style={[styles.title, {color: palette.text}]}>{t('language.title')}</Text>
    <Text style={[styles.subtitle, {color: palette.muted}]}>{t('language.subtitle')}</Text>
    <View style={[styles.group, {backgroundColor: palette.panel}]}>
      {LANGUAGE_OPTIONS.map(({code, label}, index) =>
        <NativePressable key={code} haptic
          onPress={() => {setError(false); void setLanguage(code).catch(() => setError(true));}}
          style={[styles.row, {borderTopColor: palette.border, borderTopWidth: index ? StyleSheet.hairlineWidth : 0}]}>
          <Text style={{color: palette.text, fontSize: 16, flex: 1}}>{label}</Text>
          {current === code && <Check size={20} color={palette.textSoft}/>}
        </NativePressable>)}
    </View>
    <Text style={[styles.subtitle, {color: palette.muted}]}>{t('language.systemHint')}</Text>
    {error && <Text accessibilityRole="alert" style={{color: palette.text}}>{t('settings.saveError')}</Text>}
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: {paddingHorizontal: 18, gap: 14},
  back: {flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 8},
  title: {fontSize: 26, fontWeight: '700'}, subtitle: {fontSize: 14, lineHeight: 20},
  group: {borderRadius: 14, overflow: 'hidden'}, row: {padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12},
});
