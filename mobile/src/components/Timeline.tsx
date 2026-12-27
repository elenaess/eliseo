import React,{useCallback,useEffect,useMemo,useState,useRef} from 'react';
import {Orbit} from './Motion';
import {FlatList, View, type FlatListProps} from 'react-native';
import {Text} from './Typography';
import {useIsFocused,useScrollToTop} from '@react-navigation/native';
import {CloudOff,Feather} from 'lucide-react-native';
import {t,useI18nVersion} from '../i18n';
import {listenToMediaPosts,type EliseoMediaPost} from '../services/media';
import {listenToComments,listenToPostLikes} from '../services/feed';
import {auth,type EliseoUser} from '../services/firebase';
import {postLinks} from '../services/postLinks';
import {Action,Empty,ui,usePlums} from './Plums';
import {PostCard,usePeople} from './PostCard';

const Card=React.memo(PostCard,(a,b)=>a.post===b.post&&a.active===b.active&&
 a.authors[a.post.authorId]===b.authors[b.post.authorId]&&
 a.authors[a.post.repostAuthorId||'']===b.authors[b.post.repostAuthorId||'']);
type Props={header?:React.ReactElement;profile?:EliseoUser;mode:'latest'|'popular'|'media';query?:string;reset?:number;create?:()=>void};
export function Timeline({header,profile,mode,query='',reset,create}:Props){
  useI18nVersion();
  const focused=useIsFocused(),p=usePlums(),uid=auth.currentUser?.uid||'';
  const [posts,setPosts]=useState<EliseoMediaPost[]>([]),[loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
  const [scores,setScores]=useState<Record<string,number>>({});
  const list=useRef<FlatList<EliseoMediaPost>>(null);
  useScrollToTop(list);
  const [onScreen,setOnScreen]=useState<Set<string>>(new Set());
  const visible=useCallback<NonNullable<FlatListProps<EliseoMediaPost>["onViewableItemsChanged"]>>(({viewableItems})=>{
    setOnScreen(new Set(viewableItems.map(v=>v.key)));
  },[]);
  useEffect(()=>{
    if(focused)list.current?.scrollToOffset({offset:0,animated:false});
  },[reset,mode,query]);
  useEffect(()=>{
    if(!focused)return;
    setFailed(false);
    return listenToMediaPosts(data=>{
      setPosts([...data].sort((a,b)=>(b.createdAt?.toMillis?.()??Infinity)-(a.createdAt?.toMillis?.()??Infinity)));
      setLoading(false);
    },profile?.uid,()=>{setLoading(false);setFailed(true);});
  },[profile?.uid,focused,retry]);
  const people=usePeople(posts.flatMap(x=>[x.authorId,x.repostAuthorId||'']).filter(id=>id!==profile?.uid));
  const authors=useMemo(()=>profile?{...people,[profile.uid]:profile}:people,[profile,people]);
  const ids=JSON.stringify(posts.map(x=>x.id));
  useEffect(()=>{
    if(!focused||mode!=='popular')return;
    const queue:string[]=JSON.parse(ids);
    const cancel:(()=>void)[]=[];
    let batch:ReturnType<typeof setTimeout>,flush:ReturnType<typeof setTimeout>|undefined;
    let pending:Record<string,number>={},closed=false;
    function subscribe(){
      for(const id of queue.splice(0,4)){
        let likes:number|undefined,comments:number|undefined;
        const update=()=>{
          if(closed||likes===undefined||comments===undefined)return;
          pending[id]=likes+2*comments;
          if(!flush)flush=setTimeout(()=>{
            const values=pending;pending={};flush=undefined;
            setScores(old=>Object.keys(values).some(k=>old[k]!==values[k])?{...old,...values}:old);
          },180);
        };
        cancel.push(listenToPostLikes(id,uid,n=>{likes=n;update()}),listenToComments(id,items=>{comments=items.length;update()}));
      }
      if(queue.length)batch=setTimeout(subscribe,30);
    }
    batch=setTimeout(subscribe,140);
    return ()=>{closed=true;clearTimeout(batch);clearTimeout(flush);cancel.forEach(stop=>stop())};
  },[mode,ids,uid,focused]);
  const data=useMemo(()=>{
    const key=query.toLowerCase().trim().replace(/^@/,'');
    const filtered=posts.filter(x=>{
      if(mode==='media'&&!x.imageUrl&&!x.richPost&&!postLinks(x.text).length)return false;
      return !key||[x.text,authors[x.authorId]?.socialName,authors[x.authorId]?.username,authors[x.repostAuthorId||'']?.username].join(' ').toLowerCase().includes(key);
    });
    if(mode==='popular')filtered.sort((a,b)=>(scores[b.id]||0)-(scores[a.id]||0));
    return filtered;
  },[posts,authors,mode,query,scores]);
  return <FlatList ref={list} style={ui.fill} data={data} keyExtractor={x=>x.id} ListHeaderComponent={header}
    onViewableItemsChanged={visible} keyboardShouldPersistTaps="handled" initialNumToRender={4} maxToRenderPerBatch={4} windowSize={5}
    contentContainerStyle={{paddingBottom:100}} keyboardDismissMode="on-drag"
    renderItem={({item})=><Card post={item} authors={authors} active={focused&&onScreen.has(item.id)}/>}
    ListEmptyComponent={loading?<View style={[ui.center,{margin:40}]}><Orbit/></View>:failed?
      <Empty icon={CloudOff} title={t('plums.failed')}><Action secondary label={t('common.retry')} onPress={()=>{setLoading(true);setRetry(v=>v+1);}}/></Empty>:
      <Empty icon={Feather} title={t(profile?'profile.emptyActivity':'feed.empty')}>
        {create&&!query&&mode==='latest'&&<Action compact label={t('feed.createTitle')} onPress={create}/>}
      </Empty>}
    ListFooterComponent={failed&&data.length?<View style={ui.section}><Text style={{color:p.muted}}>{t('plums.failed')}</Text></View>:undefined}/>
}
