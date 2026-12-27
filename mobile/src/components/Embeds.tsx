import {useAppAppearance} from '../context/AppAppearanceContext';
import React,{useState,useEffect,useMemo} from 'react';
import {Alert, Image, Linking, Pressable, View, StyleSheet} from 'react-native';
import {Text} from './Typography';
import {useIsFocused} from '@react-navigation/native';
import {ArrowUpRight,BookOpen,Play,X} from 'lucide-react-native';
import {WebView} from 'react-native-webview';
import {linkMetadata,postLinks,type PostLink,type Metadata} from '../services/postLinks';
import {usePlums,ui} from './Plums';
import {t} from '../i18n';

function Embed({item,active}:{item:PostLink;active:boolean}) {
  const p=usePlums(),focused=useIsFocused();
  const [info,setInfo]=useState<Metadata>({}),[playing,setPlaying]=useState(false),[failed,setFailed]=useState(false);
  const {dataSaver}=useAppAppearance();
  const {kind,id,url}=item, video=kind==='youtube';
  useEffect(()=>{
    if(!focused||!active){setPlaying(false);return;}
    if(dataSaver)return;
    let alive=true;
    const timer=setTimeout(()=>{void linkMetadata({kind,id,url}).then(data=>{if(alive)setInfo(data);});},130);
    return ()=>{clearTimeout(timer);alive=false;};
  },[kind,id,url,active,focused,dataSaver]);
  const external=()=>Linking.openURL(url).catch(()=>Alert.alert(t('plums.linkError')));
  const src='https://www.youtube-nocookie.com/embed/'+id+'?playsinline=1&autoplay=1';
  return <View style={[ui.card,{borderColor:p.border,backgroundColor:p.bg}]}>
    {video&&(playing&&focused&&active?
      <View style={{width:'100%',aspectRatio:16/9,minHeight:200,backgroundColor:'black'}}>
        <WebView source={{uri:src,headers:{Referer:'https://com.eliseo.app/'}}}
          allowsFullscreenVideo mediaPlaybackRequiresUserAction={false}
          allowFileAccess={false} mixedContentMode="never" thirdPartyCookiesEnabled={false}
          onShouldStartLoadWithRequest={req=>req.url===src||req.url==='about:blank'||req.url.startsWith('https://www.youtube-nocookie.com/embed/')}
          onError={()=>{setPlaying(false);setFailed(true);}}/>
      </View>:
      <Pressable accessibilityRole="button" accessibilityLabel={t('plums.play')} onPress={()=>failed?external():setPlaying(true)}
        style={[ui.center,{aspectRatio:16/9,width:'100%',backgroundColor:'#271B3C'}]}>
        {!dataSaver&&focused&&active&&<Image source={{uri:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'}} resizeMode="cover" style={StyleSheet.absoluteFill}/>}
        <View style={[ui.center,{borderRadius:15,width:58,height:40,backgroundColor:'#E81B32'}]}>
          <Play size={20} fill="white" color="white"/>
        </View>
      </Pressable>)}
    <View style={[ui.row,{padding:13}]}>
      <Pressable accessibilityRole="link" onPress={external} style={{flex:1,gap:5}}>
        <View style={ui.row}>{!video&&<BookOpen color={p.accent} size={16}/>}
          <Text style={{color:p.accent,fontSize:12,fontWeight:'700'}}>{video?'YouTube':'DOI'}</Text>
          <ArrowUpRight color={p.accent} size={15}/>
        </View>
        <Text numberOfLines={3} style={{fontSize:15,lineHeight:20,fontWeight:'700',color:p.text}}>
          {info.title||(video?t('plums.watch'):id)}
        </Text>
        {!!info.byline&&<Text numberOfLines={2} style={[ui.hint,{color:p.textSoft}]}>{info.byline}</Text>}
        {!!info.publication&&<Text numberOfLines={2} style={[ui.hint,{color:p.muted}]}>{info.publication}</Text>}
        {!video&&!!info.title&&<Text numberOfLines={1} style={{color:p.accent,fontSize:12}}>{id}</Text>}
      </Pressable>
      {playing&&<Pressable hitSlop={9} accessibilityLabel={t('common.close')} onPress={()=>setPlaying(false)}><X size={21} color={p.text}/></Pressable>}
    </View>
  </View>;
}
export function Embeds({text,active=true}:{text:string;active?:boolean}) {
  const items=useMemo(()=>postLinks(text),[text]);
  return <>{items.map(item=><Embed key={item.url} item={item} active={active}/>)}</>;
}
