import {useWarmSubscription} from '../components/useStill';
import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,View} from 'react-native';
import {ArrowLeft,MessageCircle,UserRound} from 'lucide-react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {auth,peekPerson,getOrCreateConversation,listenToUserProfile,type EliseoUser} from '../services/firebase';
import {Action,Empty,Header,IconButton,ui,usePlums} from '../components/Plums';
import {SocialProfile} from '../components/SocialProfile';
import {t,useI18nVersion} from '../i18n';

export function PublicProfileScreen({route,navigation}:NativeStackScreenProps<RootStackParamList,'PublicProfile'>){
  useI18nVersion();
  const p=usePlums(),uid=route.params.uid;
  const [user,setUser]=useState<EliseoUser|null|undefined>(()=>peekPerson(uid)),[busy,setBusy]=useState(false);
  const warm=useWarmSubscription();
  useEffect(()=>{setUser(peekPerson(uid));},[uid]);
  useEffect(()=>{if(warm)return listenToUserProfile(uid,setUser);},[uid,warm]);
  async function send(){
    const me=auth.currentUser?.uid;
    if(!user||!me||busy||me===uid)return;
    setBusy(true);
    try{
      const conversationId=await getOrCreateConversation(me,uid);
      if(navigation.isFocused())navigation.replace('Chat',{conversationId,name:user.username,otherUid:uid});
    }catch{Alert.alert(t('plums.failed'));}finally{setBusy(false);}
  }
  if(!user)return <View style={ui.fill}>
    <Header title={t('profile.title')} leading={<IconButton icon={ArrowLeft} label={t('common.back')} onPress={navigation.goBack}/>}/>
    {user===null?<Empty icon={UserRound} title={t('messages.noUser')}/>:<ActivityIndicator color={p.accent}/>}
  </View>;
  return <SocialProfile key={uid} user={user} back={navigation.goBack}
    actions={<Action compact busy={busy} icon={MessageCircle} label={t('messages.message')} onPress={send}/>}/>;
}
