import {Header,IconButton} from '../components/Plums';
import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Text} from '../components/Typography';
import {Group,Row} from '../components/AccountRows';
import {ArrowLeft, Globe2} from 'lucide-react-native';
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
  return <View style={{flex:1}}>
      <Header title={t('language.title')} leading={<IconButton icon={ArrowLeft} label={t('common.back')} onPress={navigation.goBack}/>}/>
      <ScrollView style={{flex: 1, backgroundColor: palette.bg}}
    contentContainerStyle={[styles.content, {paddingTop: 4, paddingBottom: insets.bottom + 24}]}>
    <Group label={t('language.subtitle')}>
      {LANGUAGE_OPTIONS.map(({code,label})=><Row key={code} icon={Globe2} title={label} selected={current===code}
       tap={()=>{setError(false);void setLanguage(code).catch(()=>setError(true))}}/>)}
    </Group>
    <Text style={[styles.subtitle, {color: palette.muted}]}>{t('language.systemHint')}</Text>
    {error && <Text accessibilityRole="alert" style={{color: palette.text}}>{t('settings.saveError')}</Text>}
  </ScrollView></View>;
}
const styles = StyleSheet.create({
  content: {paddingHorizontal: 18, gap: 14},
  back: {flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 8},
  title: {fontSize: 26, fontWeight: '700'}, subtitle: {fontSize: 14, lineHeight: 20},
  group: {borderRadius: 14, overflow: 'hidden'}, row: {padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12},
});
