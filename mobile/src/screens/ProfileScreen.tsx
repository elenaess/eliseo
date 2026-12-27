import {BookOpen,Plug,ArrowLeft} from 'lucide-react-native';
import {useFocusEffect} from '@react-navigation/native';
import {ProfileCover, SocialProfile} from '../components/SocialProfile';
import {Action,Header,IconButton,ui,usePlums} from '../components/Plums';
import {t,useI18nVersion} from '../i18n';
import React, {
  useEffect,
  useState,
} from 'react';

import {Pressable, Alert, BackHandler, ActivityIndicator, ScrollView, View} from 'react-native';
import {Text, TextInput} from '../components/Typography';

import type {
  BottomTabScreenProps,
  } from '@react-navigation/bottom-tabs';

import type {
  CompositeScreenProps,
  } from '@react-navigation/native';

import type {
  NativeStackScreenProps,
  } from '@react-navigation/native-stack';

import {
  Bell,

  ChevronRight,
  CreditCard,
  LogOut,
  Palette,
  Pencil,
  Settings,
  } from 'lucide-react-native';


import {
  useSafeAreaInsets,
  } from 'react-native-safe-area-context';

import {
  signOut,
  } from '@react-native-firebase/auth';

import {
  ProfileStatusRow,
} from '../components/ProfileStatusRow';

import {
  auth,
  EliseoUser,
  listenToUserProfile,
  updateUserProfile,
  updateUserBanner,
  } from '../services/firebase';

import {
  pickSingleImage,
  updateProfileAvatar,
  } from '../services/media';

import {
  uploadAvatar,
  uploadCommunityImage,
} from '../services/storage';

import {
  unregisterPushForUser,
} from '../services/push';

import type {
  MainTabParamList,
  RootStackParamList,
} from '../types/navigation';

type Props =
  CompositeScreenProps<
    BottomTabScreenProps<
      MainTabParamList,
      'Profile'
    >,
    NativeStackScreenProps<
      RootStackParamList
    >
  >;

export function ProfileScreen({
  navigation,
}: Props) {
  const [socialName,setSocialName]=useState('');
  const insets =
    useSafeAreaInsets();


  const [
    profile,
    setProfile,
  ] =
    useState<
      EliseoUser | null
    >(null);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    editing,
    setEditing,
  ] =
    useState(false);

  const [
    username,
    setUsername,
  ] =
    useState('');

  const [
    bio,
    setBio,
  ] =
    useState('');

  const [
    saving,
    setSaving,
  ] =
    useState(false);

  const [
    selectedAvatar,
    setSelectedAvatar,
  ] =
    useState<
      Awaited<
        ReturnType<
          typeof pickSingleImage
        >
      >
    >(null);

  const [
    selectedBanner,
    setSelectedBanner,
  ] =
    useState<
      Awaited<
        ReturnType<
          typeof pickSingleImage
        >
      >
    >(null);

  const [
    error,
    setError,
  ] =
    useState('');

  useEffect(() => {
    const user =
      auth.currentUser;

    if (!user) {
      setLoading(false);
      return;
    }

    const unsubscribe =
      listenToUserProfile(
        user.uid,
        incomingProfile => {
          setProfile(
            incomingProfile,
          );

          setLoading(false);
        },
      );

    return unsubscribe;
  }, []);

  async function chooseAvatar() {
    if (saving) {
      return;
    }

    try {
      setError('');

      const image =
        await pickSingleImage();

      if (image) {
        setSelectedAvatar(
          image,
        );
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível escolher a foto.',
      );
    }
  }

  async function chooseBanner() {
    if (saving) {
      return;
    }

    try {
      setError('');
      const image =
        await pickSingleImage();

      if (image) {
        setSelectedBanner(image);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível escolher o banner.',
      );
    }
  }

  async function save() {
    const user =
      auth.currentUser;

    if (!user) {
      return;
    }

    try {
      setSaving(true);
      setError('');

      await updateUserProfile(
        user.uid,
        username,
        bio, socialName,
      );

      if (selectedAvatar) {
        const uploaded =
          await uploadAvatar(
            user.uid,
            selectedAvatar,
          );

        await updateProfileAvatar(
          user.uid,
          uploaded.url,
        );
      }

      if (selectedBanner) {
        const uploadedBanner =
          await uploadCommunityImage(
            user.uid,
            selectedBanner,
          );

        await updateUserBanner(
          user.uid,
          uploadedBanner.url,
        );
      }

      setSelectedAvatar(null);
      setSelectedBanner(null);
      setEditing(false);
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : 'Não foi possível salvar o perfil.';

      setError(message);
    } finally {
      setSaving(false);
    }
  }

  function cancelEditing() {
    setSocialName(profile?.socialName||'');
    setUsername(
      profile?.username ??
        '',
    );

    setBio(
      profile?.bio ??
        '',
    );

    setSelectedAvatar(null);
    setSelectedBanner(null);
    setError('');
    setEditing(false);
  }

  async function logout() {
    const user =
      auth.currentUser;

    if (user) {
      await unregisterPushForUser(
        user.uid,
      );
    }

    await signOut(auth);
  }

  useI18nVersion();
  const p=usePlums();
  const [account,setAccount]=useState(false);
  useFocusEffect(React.useCallback(()=>{
    const listener=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(saving)return true;
      if(editing){cancelEditing();return true;}
      if(account){setAccount(false);return true;}
      return false;
    });
    return ()=>listener.remove();
  },[account,editing,saving,profile]));
  function startEdit(){
    cancelEditing();
    setEditing(true);
  }
  const exit=()=>Alert.alert(t('auth.logout'),undefined,[{text:t('common.cancel')},{text:t('profile.logout'),style:'destructive',
    onPress:()=>void logout().catch(()=>Alert.alert(t('plums.failed')))}]);
  if(loading)return <View style={[ui.fill,ui.center]}><ActivityIndicator color={p.accent}/></View>;
  const user:EliseoUser=profile||{uid:auth.currentUser?.uid||'',username:auth.currentUser?.displayName||t('plums.member'),email:''};
  if(editing)return <ScrollView keyboardShouldPersistTaps="handled" style={{backgroundColor:p.panel}} contentContainerStyle={{paddingBottom:34}}>
    <ProfileCover user={{...user,avatar:selectedAvatar?.uri||profile?.avatar,banner:selectedBanner?.uri||profile?.banner}}
      back={()=>{if(!saving)cancelEditing();}} chooseAvatar={chooseAvatar} chooseBanner={chooseBanner}/>
    <View style={[ui.section,{gap:13}]}>
      <Text style={[ui.heading,{color:p.text}]}>{t('profile.edit')}</Text>
      <Text style={{color:p.textSoft,fontWeight:'700'}}>Nome social</Text>
      <View style={[ui.field,{backgroundColor:p.bg,borderColor:p.field}]}>
        <TextInput style={[ui.input,{color:p.text}]} editable={!saving} autoCapitalize="words" maxLength={60}
          accessibilityLabel="Nome social" value={socialName} onChangeText={setSocialName} placeholder="Como você quer aparecer (opcional)" placeholderTextColor={p.muted}/>
      </View>
      <Text style={{color:p.textSoft,fontWeight:'700'}}>{t('profile.username')}</Text>
      <View style={[ui.field,{backgroundColor:p.bg,borderColor:p.field}]}>
        <Text style={{color:p.accent,fontWeight:'700',fontSize:17}}>@</Text>
        <TextInput style={[ui.input,{color:p.text}]} editable={!saving} autoCapitalize="none" autoCorrect={false}
          maxLength={32} value={username} onChangeText={setUsername} placeholder={t('profile.username')} placeholderTextColor={p.muted}/>
      </View>
      <View style={[ui.row,{justifyContent:'space-between'}]}>
        <Text style={{color:p.textSoft,fontWeight:'700'}}>{t('profile.bio')}</Text>
        <Text style={{color:p.muted}}>{bio.length} / 120</Text>
      </View>
      <TextInput editable={!saving} style={[ui.field,{backgroundColor:p.bg,borderColor:p.field,minHeight:112,paddingVertical:12,fontSize:16,color:p.text}]}
        multiline textAlignVertical="top" maxLength={120} value={bio} onChangeText={setBio} placeholder={t('profile.bioPlaceholder')} placeholderTextColor={p.muted}/>
      {!!error&&<Text style={{color:p.danger}}>{error}</Text>}
      <Action busy={saving} label={t('common.save')} onPress={save}/>
      <Action secondary disabled={saving} label={t('common.cancel')} onPress={cancelEditing}/>
    </View>
  </ScrollView>;
  if(account){
    const menu=[
      [Palette,'appearance.title','Appearance'],[Bell,'plums.notifications','Notifications'],
      [Settings,'plums.settings','Settings'],[Plug,'plums.integrations','Integrations'],
      [BookOpen,'plums.library','Library'],[CreditCard,'profileExtra.pixPayments','Finance'],
    ] as const;
    return <View style={ui.fill}>
      <Header title={t('profile.account')} leading={<IconButton icon={ArrowLeft} label={t('common.back')} onPress={()=>setAccount(false)}/>}/>
      <ScrollView contentContainerStyle={[ui.section,{paddingTop:4,paddingBottom:insets.bottom+24}]}>
        <Pressable onPress={startEdit} style={[ui.row,{padding:17,borderRadius:24,backgroundColor:p.panel}]}>
          <View style={ui.fill}>
            <Text style={[ui.heading,{color:p.text}]}>{user.socialName||user.username}</Text>
            <Text style={[ui.hint,{color:p.muted}]}>@{user.username}</Text>
          </View>
          <Pencil size={20} color={p.textSoft}/>
        </Pressable>
        <ProfileStatusRow/>
        <View style={{gap:14}}>
          {[menu.slice(0,3),menu.slice(3)].map((group,index)=><View key={index} style={{borderRadius:24,overflow:'hidden',backgroundColor:p.panel}}>
          {group.map(([Icon,label,route],i)=><Pressable key={route} onPress={()=>navigation.navigate(route)}
            style={({pressed})=>[ui.row,{paddingHorizontal:16,gap:14,minHeight:60,backgroundColor:pressed?p.wash:p.panel}]}>
            <Icon size={20} color={p.textSoft}/><Text style={[ui.fill,ui.body,{color:p.text,fontSize:16,fontWeight:"700"}]}>{t(label)}</Text>
            <ChevronRight color={p.faint} size={18}/>
          </Pressable>)}
        </View>)}
        </View>
        <Pressable onPress={exit} style={[ui.row,{justifyContent:'center',minHeight:54}]}>
          <LogOut size={18} color={p.danger}/><Text style={{fontWeight:'700',color:p.danger,fontSize:15}}>{t('profile.logout')}</Text>
        </Pressable>
      </ScrollView>
    </View>;
  }
  return <SocialProfile user={user} account={()=>setAccount(true)} create={()=>navigation.navigate('Compose')}
    actions={<Action compact secondary icon={Pencil} label={t('profile.edit')} onPress={startEdit}/>}/>;
}
