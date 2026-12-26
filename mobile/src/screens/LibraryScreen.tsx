import React from 'react';
import {ScrollView,View} from 'react-native';
import {ArrowLeft} from 'lucide-react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {t,useI18nVersion} from '../i18n';
import type {RootStackParamList} from '../types/navigation';
import {Header,IconButton,ui} from '../components/Plums';
import {LibraryPanel} from '../components/LibraryPanels';
export function LibraryScreen({navigation}:NativeStackScreenProps<RootStackParamList,'Library'>){
  useI18nVersion();
  return <View style={ui.fill}>
    <Header title={t('plums.library')} leading={<IconButton label={t('common.back')} icon={ArrowLeft} onPress={navigation.goBack}/>}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.pad}><LibraryPanel/></ScrollView>
  </View>;
}
