import React,{useState} from 'react';
import {Pressable, View, ScrollView} from 'react-native';
import {Text} from '../components/Typography';
import {ArrowLeft,Check,Moon,Sun} from 'lucide-react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {useAppAppearance} from '../context/AppAppearanceContext';
import {Header,IconButton,ui,usePlums} from '../components/Plums';
import {Wordmark} from '../components/LogoMark';
import {t,useI18nVersion} from '../i18n';
export function AppearanceScreen({navigation}:NativeStackScreenProps<RootStackParamList,'Appearance'>){
  const p=usePlums(),{isWhite,setBackground,loading}=useAppAppearance();
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  useI18nVersion();
  async function choose(light:boolean){
    if(busy||loading||light===isWhite)return;
    setBusy(true);setError(false);
    try{await setBackground(light?'white':'default');}catch{setError(true);}finally{setBusy(false);}
  }
  return <View style={ui.fill}>
    <Header title={t('appearance.title')} leading={<IconButton label={t('common.back')} icon={ArrowLeft} onPress={navigation.goBack}/>}/>
    <ScrollView contentContainerStyle={ui.section}>
      {[true,false].map(light=>{
        const Icon=light?Sun:Moon;
        const active=light===isWhite;
        return <Pressable key={String(light)} accessibilityRole="radio" accessibilityState={{checked:active}} disabled={busy||loading}
          onPress={()=>choose(light)} style={[ui.card,{borderColor:active?p.accent:p.border,borderWidth:2,backgroundColor:p.panel}]}>
          <View style={[ui.center,{backgroundColor:light?'#FAF9F7':'#191816',paddingVertical:29}]}><Wordmark width={128}/></View>
          <View style={[ui.row,ui.section]}>
            <Icon color={p.accent} size={20}/><Text style={[ui.fill,ui.heading,{color:p.text}]}>{t(light?'plums.light':'plums.dark')}</Text>
            {active&&<Check color={p.accent} size={19}/>}
          </View>
        </Pressable>;
      })}
      {error&&<Text style={{color:p.danger}}>{t('plums.failed')}</Text>}
    </ScrollView>
  </View>;
}
