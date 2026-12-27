import React,{useEffect,useState} from 'react';
import {Pressable,View} from 'react-native';
import {Bell,Search,X,Plus} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {MainTabParamList,RootStackParamList} from '../types/navigation';
import {Aurora,IconButton,SearchBox,Sections,ui,usePlums} from '../components/Plums';
import {Timeline} from '../components/Timeline';
import {LogoMark} from '../components/LogoMark';
import {t,useI18nVersion} from '../i18n';

type Props=CompositeScreenProps<BottomTabScreenProps<MainTabParamList,'Feed'>,NativeStackScreenProps<RootStackParamList>>;
export function FeedScreen({navigation,route}:Props){
  useI18nVersion();
  const safe=useSafeAreaInsets(),p=usePlums();
  const [index,setIndex]=useState(0),[search,setSearch]=useState(false),[query,setQuery]=useState('');
  const reset=route.params?.published;
  useEffect(()=>{setIndex(0);setQuery('');setSearch(false);},[reset]);
  return <View style={[ui.fill,{backgroundColor:p.bg}]}>
    <View style={{paddingTop:safe.top+6,backgroundColor:p.panel,overflow:'hidden'}}>
      <Aurora height={safe.top+112}/>
      <View style={[ui.row,{justifyContent:'space-between',paddingHorizontal:15,minHeight:54}]}>
        <IconButton label={t(search?'common.close':'navigation.search')} icon={search?X:Search}
          onPress={()=>{setSearch(!search);setQuery('');}}/>
        <LogoMark size={43}/>
        <IconButton icon={Bell} label={t('plums.notifications')} onPress={()=>navigation.navigate('Notifications')}/>
      </View>
      {search&&<View style={[ui.pad,{paddingVertical:7}]}><SearchBox autoFocus placeholder={t('feed.searchPosts')} value={query} onChange={setQuery}/></View>}
      <Sections items={[t('feed.forYou'),t('feed.trending'),t('plums.media')]} index={index} onChange={setIndex}/>
    </View>
    <Timeline mode={index===0?'latest':index===1?'popular':'media'} query={query} reset={reset}/>
    {!search&&<Pressable accessibilityRole="button" accessibilityLabel={t('feed.createTitle')} onPress={()=>navigation.navigate('Compose')}
      style={({pressed})=>[ui.center,{position:'absolute',right:19,bottom:20,width:57,height:57,borderRadius:29,backgroundColor:'#096E68',elevation:6,transform:[{scale:pressed?.91:1}]}]}><Plus color="#FFF" size={29}/></Pressable>}
  </View>;
}
