import React,{useEffect,useState} from 'react';
import {ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowLeft} from 'lucide-react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {PostCard,Comments,usePeople} from '../components/PostCard';
import {Header,IconButton,Sections,ui,usePlums} from '../components/Plums';
import {Text} from '../components/Typography';
import {Orbit} from '../components/Motion';
import {listenToPost,type EliseoMediaPost} from '../services/media';
import {listenToComments,type EliseoComment} from '../services/feed';

export function ThreadScreen({navigation,route}:NativeStackScreenProps<RootStackParamList,'Thread'>){
 const p=usePlums(),safe=useSafeAreaInsets(),id=route.params.postId;
 const [index,select]=useState(route.params.comments?1:0);
 const [post,setPost]=useState<EliseoMediaPost|null>(),[comments,set]=useState<EliseoComment[]>([]);
 const people=usePeople(post?[post.authorId,post.repostAuthorId||'']:[]);
 useEffect(()=>listenToPost(id,setPost),[id]);
 useEffect(()=>{if(index===1)return listenToComments(id,set)},[id,index]);
 return <View style={[ui.fill,{backgroundColor:p.panel}]}>
  <Header title="Publicação" leading={<IconButton plain icon={ArrowLeft} label="Voltar" onPress={()=>navigation.goBack()}/>}/>
  <Sections items={['Post','Comentários']} index={index} onChange={select}/>
  <ScrollView key={index} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:safe.bottom+24}}>
   {post===undefined?<View style={[ui.center,ui.section]}><Orbit/></View>:!post?<Text style={[ui.section,{color:p.muted}]}>Publicação indisponível.</Text>:
    index===0?<PostCard detail post={post} active authors={people} onComments={()=>select(1)}/>:
    <View style={[ui.section,{gap:20}]}>
     <Text numberOfLines={3} style={[ui.body,{color:p.muted}]}>{post.text||'Publicação com mídia'}</Text>
     {!comments.length&&<Text style={[ui.heading,{color:p.text}]}>Deixe o primeiro comentário</Text>}
     <Comments post={post} items={comments}/>
    </View>}
  </ScrollView>
 </View>
}
