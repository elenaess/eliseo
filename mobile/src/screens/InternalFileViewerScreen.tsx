import {usePlums} from '../components/Plums';
import React, {useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Image, Linking, StyleSheet, View} from 'react-native';
import {Text} from '../components/Typography';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowLeft, ExternalLink, FileWarning} from 'lucide-react-native';
import Pdf from 'react-native-pdf';
import RNFS from 'react-native-fs';
import {Reader, ReaderProvider} from '@epubjs-react-native/core';
import {useFileSystem} from '@epubjs-react-native/file-system';
import {WebView} from 'react-native-webview';
import {NativePressable} from '../components/NativePressable';
import {t,useI18nVersion} from '../i18n';
import {inferInternalViewerKind,isSafeRemoteFileUrl,safeRemoteFileOrigin,safeViewerFileName} from '../recovered/v36/fileViewer';
import {colors as baseColors,radii} from '../theme';
import type {RootStackParamList} from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList,'FileViewer'>;

// Unlike the old persistent URL-keyed cache, keep a temporary per-view file. This
// prevents another signed-in account from reusing a previously cached private file.
function usePrivateReaderFile(url:string, fileName:string, kind:string) {
  const [result,setResult] = useState<{source:string;kind:string;uri:string;loading:boolean;failed:boolean}>({source:'',kind:'',uri:'',loading:true,failed:false});
  useEffect(()=>{
    if (!isSafeRemoteFileUrl(url) || (kind!=='pdf' && kind!=='epub')) {
      setResult({source:url,kind,uri:'',loading:false,failed:false});
      return;
    }
    let cancelled=false;
    let jobId:number|undefined;
    const path=RNFS.CachesDirectoryPath+'/psiu-view-'+Date.now()+'-'+Math.random().toString(36).slice(2)+'-'+safeViewerFileName(fileName)+'.'+kind;
    const partial=path+'.part';
    const remove=async (target:string) => {try {if(await RNFS.exists(target)) await RNFS.unlink(target);} catch {/* already removed or download is closing */}};
    const clean=async()=>{await Promise.all([remove(path),remove(partial)]);};
    setResult({source:url,kind,uri:'',loading:true,failed:false});
    void (async()=>{
      try {
        const job=RNFS.downloadFile({fromUrl:url,toFile:partial,connectionTimeout:20000,readTimeout:60000});
        jobId=job.jobId;
        const response=await job.promise;
        if (cancelled) return;
        if (response.statusCode<200 || response.statusCode>=300 || response.bytesWritten<=0) throw new Error('Download failed');
        const info=await RNFS.stat(partial);
        if(!Number.isFinite(Number(info.size)) || Number(info.size)<=0) throw new Error('Empty file');
        if(cancelled) return;
        await RNFS.moveFile(partial,path);
        if(!cancelled) setResult({source:url,kind,uri:'file://'+path,loading:false,failed:false});
      } catch {
        if(!cancelled) setResult({source:url,kind,uri:'',loading:false,failed:true});
      } finally {
        if(cancelled) await clean();
        else await remove(partial);
      }
    })();
    return ()=>{
      cancelled=true;
      if(jobId!==undefined) {try {RNFS.stopDownload(jobId);} catch {/* completed */}}
      void clean();
    };
  },[url,fileName,kind]);
  return result.source===url && result.kind===kind ? result : {source:url,kind,uri:'',loading:kind==='pdf'||kind==='epub',failed:false};
}

function ViewerContent({route,navigation}:Props) {
  const skin=usePlums();
  const colors=React.useMemo(()=>({...baseColors,...skin,blue:skin.accent,red:skin.danger}),[skin]);
  const styles=React.useMemo(()=>makeStyles(colors),[colors]);

  useI18nVersion();
  const insets=useSafeAreaInsets();
  const {url,title,fileName,contentType}=route.params;
  const kind=useMemo(()=>inferInternalViewerKind(contentType,fileName),[contentType,fileName]);
  const safe=isSafeRemoteFileUrl(url);
  const file=usePrivateReaderFile(url,fileName||'arquivo',kind);
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[url,kind]);
  const origin=useMemo(()=>safeRemoteFileOrigin(url),[url]);
  const loading=safe && (kind==='pdf'||kind==='epub') && file.loading;
  const error=failed||file.failed;
  const external=async()=>{
    // External handling occurs only on an explicit tap; no automatic Google Docs
    // preview, since the file URL may grant access to a private document.
    if(!safe) return;
    try {await Linking.openURL(url);} catch {setFailed(true);}
  };
  const unsupported=!safe||error||kind==='unsupported'||kind==='office';
  let body:React.ReactNode;
  if(loading){
    body=<View style={styles.center}><ActivityIndicator color={colors.blue}/><Text style={styles.muted}>{t('viewer.preparing')}</Text></View>;
  }else if(unsupported){
    body=<View style={styles.center}>
      <FileWarning size={42} color={colors.faint}/>
      <Text style={styles.heading}>{!safe?t('viewer.invalid'):error?t('viewer.openError'):t('viewer.noPlayer')}</Text>
      {!error&&safe&&<Text style={styles.muted}>{t('viewer.noConvert')}</Text>}
      {safe&&<NativePressable haptic onPress={()=>void external()} style={styles.button}><View style={styles.buttonInner}><ExternalLink size={16} color={colors.textSoft}/><Text style={styles.buttonText}>{t('viewer.openOther')}</Text></View></NativePressable>}
    </View>;
  }else if(kind==='image'){
    body=<Image style={styles.fill} source={{uri:url}} resizeMode="contain" onError={()=>setFailed(true)}/>;
  }else if(kind==='pdf' && file.uri){
    body=<Pdf style={styles.fill} source={{uri:file.uri,cache:false}} trustAllCerts={false} enablePaging={false} horizontal={false} onError={()=>setFailed(true)} renderActivityIndicator={()=><ActivityIndicator color={colors.blue}/>}/>;
  }else if(kind==='epub' && file.uri){
    body=<Reader src={file.uri} fileSystem={useFileSystem} allowScriptedContent={false} allowPopups={false} onDisplayError={()=>setFailed(true)}/>;
  }else if(kind==='web'){
    body=<WebView style={styles.web} source={{uri:url}} originWhitelist={['*']}
      javaScriptEnabled={false} domStorageEnabled={false} allowFileAccess={false} allowContentAccess={false}
      allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never" sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} incognito
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request=>{
        return origin!==null && safeRemoteFileOrigin(request.url)===origin;
      }}
      onError={()=>setFailed(true)} onHttpError={()=>setFailed(true)}/>;
  }else{
    body=<View style={styles.center}><Text style={styles.muted}>{t('viewer.invalid')}</Text></View>;
  }
  return <View style={[styles.root,{paddingTop:insets.top,paddingBottom:Math.max(4,insets.bottom)}]}>
    <View style={styles.header}>
      <NativePressable haptic onPress={()=>navigation.goBack()} style={styles.headerButton}>
        <ArrowLeft color={colors.text} size={22}/>
      </NativePressable>
      <Text numberOfLines={1} style={styles.title}>{title||fileName||t('viewer.invalid')}</Text>
      {safe?<NativePressable haptic onPress={()=>void external()} style={styles.headerButton}><ExternalLink color={colors.textSoft} size={19}/></NativePressable>:<View style={styles.headerButton}/>}
    </View>
    <View style={styles.fill}>{body}</View>
  </View>;
}

export function InternalFileViewerScreen(props:Props) {
  return <ReaderProvider><ViewerContent key={props.route.key} {...props}/></ReaderProvider>;
}
const makeStyles = (colors:typeof baseColors) => StyleSheet.create({
  root:{flex:1,backgroundColor:colors.bg},
  header:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,minHeight:53,borderBottomWidth:1,borderBottomColor:colors.border,gap:8},
  headerButton:{width:42,height:42,alignItems:'center',justifyContent:'center'},
  title:{flex:1,color:colors.text,fontSize:15,fontWeight:'700'},
  fill:{flex:1},
  web:{flex:1,backgroundColor:colors.bg},
  center:{flex:1,alignItems:'center',justifyContent:'center',gap:12,padding:24},
  heading:{color:colors.text,fontSize:16,fontWeight:'700',textAlign:'center'},
  muted:{color:colors.muted,textAlign:'center',lineHeight:20},
  button:{borderWidth:1,borderColor:colors.border,borderRadius:radii.md,paddingHorizontal:16,paddingVertical:10},
  buttonInner:{flexDirection:'row',alignItems:'center',gap:8},
  buttonText:{color:colors.textSoft,fontWeight:'600'},
});
