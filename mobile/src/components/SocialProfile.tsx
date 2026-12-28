import {LinkedText} from '../components/LinkedText';
import React,{useState} from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import {ProfileText as Text} from './Typography';
import {Camera,GraduationCap,Settings,ArrowLeft} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import type {EliseoUser} from '../services/firebase';
import {t,useI18nVersion} from '../i18n';
import {Avatar} from './Avatar';
import {MusicActivityCard} from './MusicActivityCard';
import {Timeline} from './Timeline';
import {LogoMark} from './LogoMark';
import {MenuButton,IconButton,Sections,ui,usePlums} from './Plums';

export function ProfileCover({user,back,account,chooseAvatar,chooseBanner,actions}:{
  user:EliseoUser;back?:()=>void;account?:()=>void;chooseAvatar?:()=>void;chooseBanner?:()=>void;actions?:React.ReactNode;
}){
  const p=usePlums(),safe=useSafeAreaInsets();
  return <>
    <View style={{height:130+safe.top,overflow:'hidden'}}>
      <LinearGradient style={StyleSheet.absoluteFill} start={{x:0,y:1}} end={{x:1,y:0}} colors={['#2B282C','#453D51','#65567E','#413650']}/>
      {user.banner?<Image resizeMethod="resize" style={StyleSheet.absoluteFill} resizeMode="cover" source={{uri:user.banner}}/>:
        <LogoMark size={236} style={{position:'absolute',opacity:0.12,top:safe.top-37,right:24,transform:[{rotate:'-14deg'}]}}/>}
      <LinearGradient style={StyleSheet.absoluteFill} colors={['#1D093639','#160D3300','#170E3618']}/>
      <View style={[ui.row,{position:'absolute',top:safe.top+9,right:15,left:15,justifyContent:'space-between'}]}>
        {back?<IconButton icon={ArrowLeft} label={t('common.back')} onPress={back}/>:<MenuButton/>}
        {account&&<IconButton icon={Settings} label={t('profile.account')} onPress={account}/>}
        {chooseBanner&&<IconButton label={t('profile.banner')} icon={Camera} onPress={chooseBanner}/>}
      </View>
    </View>
    <View style={[ui.pad,ui.row,{justifyContent:'space-between',alignItems:'flex-end',marginTop:-42}]}>
      <Pressable accessibilityLabel={t('servers.photo')} disabled={!chooseAvatar} onPress={chooseAvatar}
        style={{borderRadius:50,padding:4,backgroundColor:p.bg}}>
        <Avatar size={87} name={user.username} uri={user.avatar}/>
        {chooseAvatar&&<View style={[ui.center,{position:'absolute',bottom:3,right:0,borderRadius:18,width:32,height:32,backgroundColor:'#6338C4'}]}>
          <Camera color="white" size={17}/>
        </View>}
      </Pressable>
      <View style={{maxWidth:'66%',paddingBottom:3}}>{actions}</View>
    </View>
  </>;
}

export function SocialProfile({user,back,account,actions,create}:{user:EliseoUser;back?:()=>void;account?:()=>void;actions:React.ReactNode;create?:()=>void}){
  useI18nVersion();
  const p=usePlums(),[index,setIndex]=useState(0);
  const affiliation=[user.course,user.institutionTag||user.institutionName].filter(Boolean).join(' · ');
  return <Timeline profile={user} mode={index?'media':'latest'} create={create} header={<View style={{backgroundColor:p.bg}}>
    <ProfileCover user={user} back={back} account={account} actions={actions}/>
    <View style={[ui.section,{gap:7,paddingVertical:12}]}>
      {!!user.socialName&&<Text selectable style={[ui.title,{color:p.text,fontSize:24}]}>{user.socialName}</Text>}
      <Text selectable style={[ui.title,{color:user.socialName?p.muted:p.text,fontSize:user.socialName?15:23}]}>@{user.username}</Text>
      {!!user.bio&&<LinkedText profile selectable style={[ui.body,{color:p.textSoft}]} text={user.bio}/>}
      {!!affiliation&&<View style={ui.row}>
        <GraduationCap size={18} color={p.accent}/>
        <Text style={[ui.fill,ui.hint,{color:p.muted}]}>{affiliation}</Text>
      </View>}
      {!!user.musicActivity&&<MusicActivityCard activity={user.musicActivity}/>}
    </View>
    <Sections index={index} items={[t('plums.posts'),t('plums.media')]} onChange={setIndex}/>
  </View>}/>;
}
