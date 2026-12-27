import React,{useEffect,useRef,useState} from 'react';
import {Alert, Keyboard, Pressable, ScrollView, View} from 'react-native';
import {Text, TextInput} from '../components/Typography';
import {Eye,ImagePlus,Pencil,Trash2,X} from 'lucide-react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {MainTabParamList} from '../types/navigation';
import {auth,listenToUserProfile,type EliseoUser} from '../services/firebase';
import {createPostWithMedia,pickSingleImage} from '../services/media';
import {uploadPostImage,type EliseoUploadFile,type UploadedFile} from '../services/storage';
import {Action,Header,IconButton,ui,usePlums} from '../components/Plums';
import {PostBody,PostIdentity,Photo} from '../components/PostCard';
import {Embeds} from '../components/Embeds';
import {t,useI18nVersion} from '../i18n';

export function ComposeScreen({navigation}:BottomTabScreenProps<MainTabParamList,'Compose'>){
  useI18nVersion();
  const p=usePlums(),uid=auth.currentUser?.uid||'';
  const [user,setUser]=useState<EliseoUser|null>(null),[text,setText]=useState('');
  const [file,setFile]=useState<EliseoUploadFile|null>(null);
  const [preview,setPreview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const uploaded=useRef<UploadedFile|null>(null),lock=useRef(false);
  const ready=!!(text.trim()||file);
  function clear(){setFile(null);uploaded.current=null;setText('');setPreview(false);setError('');}
  useEffect(()=>{
    clear();
    if(uid)return listenToUserProfile(uid,setUser);
  },[uid]);
  async function choose(){
    try{
      const image=await pickSingleImage();
      if(image){setFile(image);uploaded.current=null;setError('');}
    }catch{setError(t('plums.pickError'));}
  }
  async function publish(){
    if(!uid||lock.current||!ready||text.length>500)return;
    lock.current=true;setBusy(true);setError('');Keyboard.dismiss();
    try{
      if(file&&!uploaded.current)uploaded.current=await uploadPostImage(uid,file);
      if(auth.currentUser?.uid!==uid)return;
      await createPostWithMedia(uid,text.trim(),file?uploaded.current:null);
      clear();
      if(navigation.isFocused())navigation.navigate('Feed',{published:Date.now()});
    }catch{setError(t('plums.publishError'));}
    finally{lock.current=false;setBusy(false);}
  }
  return <View style={ui.fill}>
    <Header leading={<IconButton icon={X} label={t('common.close')} disabled={busy} onPress={()=>navigation.goBack()}/>} title={t(preview?'plums.preview':'feed.createTitle')}
      actions={<Action compact label={t('common.publish')} onPress={publish} busy={busy} disabled={!ready}/>}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:15,paddingTop:6,gap:14,paddingBottom:44}}>
      <View style={[ui.card,ui.section,{borderColor:"transparent",backgroundColor:p.bg,paddingHorizontal:5}]}>
        <PostIdentity person={user}/>
        {preview?<PostBody active preview post={{id:'preview',authorId:uid,text:text.trim(),imageUrl:file?.uri}}/>:
          <>
            <TextInput accessibilityLabel={t('feed.composer')} placeholder={t('feed.composer')} placeholderTextColor={p.muted}
              editable={!busy} value={text} onChangeText={v=>{setText(v);setError('');}}
              multiline maxLength={500} textAlignVertical="top" style={{minHeight:168,fontSize:20,lineHeight:28,color:p.text,paddingHorizontal:0}}/>
            {file&&<View><Photo uri={file.uri}/><View style={{position:'absolute',top:8,right:8}}>
              <IconButton label={t('plums.removePhoto')} icon={X} disabled={busy} onPress={()=>{setFile(null);uploaded.current=null;}}/>
            </View></View>}
            <Embeds text={text}/>
            <View style={[ui.row,{borderTopWidth:1,borderColor:p.border,paddingTop:9,justifyContent:'space-between'}]}>
              <Pressable style={[ui.row,{minHeight:40}]} disabled={busy} onPress={choose}>
                <ImagePlus color={p.accent} size={22}/><Text style={{fontWeight:'700',color:p.accent}}>{t(file?'plums.changePhoto':'common.image')}</Text>
              </Pressable>
              <Text style={[ui.hint,{color:text.length>=480?p.danger:p.muted}]}>{text.length} / 500</Text>
            </View>
          </>}
      </View>
      {!preview&&!ready&&<Text style={[ui.hint,{color:p.muted,paddingHorizontal:5}]}>{t('plums.linkHint')}</Text>}
      {!!error&&<Text accessibilityLiveRegion="polite" style={{color:p.danger}}>{error}</Text>}
      <View style={ui.row}>
        <View style={ui.fill}><Action secondary icon={preview?Pencil:Eye} label={t(preview?'common.edit':'plums.preview')}
          disabled={busy||!ready} onPress={()=>{Keyboard.dismiss();setPreview(v=>!v);}}/></View>
        {ready&&<IconButton icon={Trash2} label={t('plums.discard')} disabled={busy} onPress={()=>Alert.alert(t('plums.discard'),
          undefined,[{text:t('common.cancel')},{text:t('common.delete'),style:'destructive',onPress:clear}])}/>}
      </View>
    </ScrollView>
  </View>;
}
