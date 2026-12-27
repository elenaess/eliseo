import {Orbit} from '../components/Motion';
import {MessageCircle,SquarePen,Search,X} from 'lucide-react-native';
import {Header,SearchBox,Empty,Action,IconButton,ui,usePlums} from '../components/Plums';
import {t,useI18nVersion} from '../i18n';
import React, {
  useEffect,
  useState,
} from 'react';

import {Keyboard,Pressable, ActivityIndicator, FlatList, View} from 'react-native';
import {Text} from '../components/Typography';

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
  Avatar,
} from '../components/Avatar';

import {
  auth,
  ConversationListItem,
  EliseoUser,
  getOrCreateConversation,
  listenToUserConversations,
  searchUsers,
} from '../services/firebase';

import type {
  MainTabParamList,
  RootStackParamList,
} from '../types/navigation';

type Props =
  CompositeScreenProps<
    BottomTabScreenProps<
      MainTabParamList,
      'Messages'
    >,
    NativeStackScreenProps<
      RootStackParamList
    >
  >;

function formatTime(
  timestamp: any,
) {
  const date =
    timestamp
      ?.toDate?.();

  if (
    !date
  ) {
    return '';
  }

  const now =
    new Date();

  if (
    date.toDateString() ===
    now.toDateString()
  ) {
    return date.toLocaleTimeString(
      'pt-BR',

      {
        hour:
          '2-digit',

        minute:
          '2-digit',
      },
    );
  }

  return date.toLocaleDateString(
    'pt-BR',

    {
      day:
        '2-digit',

      month:
        '2-digit',
    },
  );
}

export function MessagesScreen({
  navigation,
}: Props) {

  const [
    conversations,
    setConversations,
  ] =
    useState<
      ConversationListItem[]
    >([]);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    searchOpen,
    setSearchOpen,
  ] =
    useState(false);

  const [
    search,
    setSearch,
  ] =
    useState('');

  const [
    results,
    setResults,
  ] =
    useState<
      EliseoUser[]
    >([]);

  const [
    searching,
    setSearching,
  ] =
    useState(false);

  const [
    opening,
    setOpening,
  ] =
    useState<
      string | null
    >(null);

  const [
    error,
    setError,
  ] =
    useState('');

  const currentUid =
    auth.currentUser?.uid ??
    '';

  useEffect(() => {
    if (
      !currentUid
    ) {
      setLoading(false);
      return;
    }

    const unsubscribe =
      listenToUserConversations(
        currentUid,

        incoming => {
          setConversations(
            incoming,
          );

          setLoading(
            false,
          );
        },
        ()=>{setError('Não foi possível carregar as conversas.');setLoading(false)},
      );

    return unsubscribe;
  }, [
    currentUid,
  ]);

  function openSearch() {
    setSearch('');
    setResults([]);
    setError('');
    setSearchOpen(true);
  }

  const lock=React.useRef(false);
  async function openUser(
    user: EliseoUser,
  ) {
    if (
      !currentUid || !user.uid || currentUid===user.uid || lock.current ||
      opening
    ) {
      return;
    }

    try {
      Keyboard.dismiss();lock.current=true;
      setOpening(
        user.uid,
      );

      setError('');

      const conversationId =
        await getOrCreateConversation(
          currentUid,
          user.uid,
        );

      if(!navigation.isFocused()||auth.currentUser?.uid!==currentUid)return;


      navigation.navigate(
        'Chat',

        {
          conversationId,

          name:
            user.socialName||user.username,

          otherUid:
            user.uid,
        },
      );
    } catch (
      caught
    ) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível abrir a conversa.',
      );
    } finally {
      lock.current=false;setOpening(null);
    }
  }

  useI18nVersion();
  const p=usePlums();
  const [filter,setFilter]=useState('');
  useEffect(()=>{
    const term=search.trim().replace(/^@/,'');
    setResults([]);setError('');setSearching(false);
    if(!searchOpen||!term||!currentUid)return;
    let alive=true;
    setSearching(true);
    const timer=setTimeout(()=>{
      searchUsers(term,currentUid).then(r=>{if(alive)setResults(r);}).catch(()=>{if(alive)setError(t('plums.failed'));})
        .finally(()=>{if(alive)setSearching(false);});
    },250);
    return ()=>{alive=false;clearTimeout(timer);};
  },[searchOpen,search,currentUid]);
  const matches=conversations.filter(c=>(c.otherUser.username+' '+(c.otherUser.socialName||'')+' '+c.lastMessage).toLowerCase().includes(filter.trim().replace(/^@/,'').toLowerCase()));
  const close=()=>{Keyboard.dismiss();setSearchOpen(false);setSearch('');setError('');};
  const row=(user:EliseoUser,c?:ConversationListItem)=><Pressable accessibilityRole="button" disabled={!!opening}
    onPress={()=>{Keyboard.dismiss();return c?navigation.navigate('Chat',{conversationId:c.id,otherUid:user.uid,name:user.socialName||user.username}):void openUser(user)}}
    style={({pressed})=>[ui.row,{gap:13,paddingHorizontal:17,paddingVertical:13,backgroundColor:pressed?p.wash:p.panel}]}>
    <Avatar size={51} uri={user.avatar} name={user.username}/>
    <View style={{flex:1,gap:5}}>
      <View style={ui.row}><Text numberOfLines={1} style={[ui.heading,ui.fill,{color:p.text,fontSize:16}]}>{user.socialName||user.username}</Text>
        {c&&<Text style={{fontSize:12,color:c.unread?p.accent:p.muted}}>{formatTime(c.lastMessageAt)}</Text>}
      </View>
      <View style={ui.row}>
        <Text numberOfLines={1} style={[ui.fill,{color:c?.unread?p.text:p.muted,fontWeight:c?.unread?'700':'400',fontSize:14}]}>
          {c?c.lastMessage||t('messages.newConversation'):'@'+user.username}
        </Text>
        {!!c?.unread&&<View style={[ui.center,{backgroundColor:'#096E68',minWidth:21,height:21,borderRadius:11,paddingHorizontal:6}]}>
          <Text style={{fontSize:12,color:'white',fontWeight:'700'}}>{c.unread>99?'99+':c.unread}</Text>
        </View>}
      </View>
    </View>
    {opening===user.uid&&<ActivityIndicator color={p.accent}/>}
  </Pressable>;
  return <View style={[ui.fill,{backgroundColor:p.bg}]}>
    <Header title={t(searchOpen?'messages.newConversation':'messages.title')} actions={
      <IconButton icon={searchOpen?X:SquarePen} active={!searchOpen} label={t(searchOpen?'common.close':'messages.new')} onPress={searchOpen?close:openSearch}/>}>
      <SearchBox placeholder={t(searchOpen?'messages.searchUser':'messages.searchConversations')}
        value={searchOpen?search:filter} onChange={searchOpen?setSearch:setFilter}/>
    </Header>
    {!!error&&<Text style={[ui.section,{color:p.danger}]}>{error}</Text>}
    {(!searchOpen&&loading)||searching?<View style={[ui.center,{margin:28}]}><Orbit/></View>:searchOpen?
      <FlatList key="people" data={results} keyboardShouldPersistTaps="handled" keyExtractor={x=>x.uid} renderItem={({item})=>row(item)}
        ListEmptyComponent={<Empty icon={Search} title={t(search.trim()?'messages.noUser':'messages.searchUser')} hint={t('messages.noConversationHint')}/>}/>:
      <FlatList key="conversations" data={matches} keyboardShouldPersistTaps="handled" keyExtractor={x=>x.id} renderItem={({item})=>row(item.otherUser,item)}
        ItemSeparatorComponent={()=><View style={{backgroundColor:p.border,height:1,marginLeft:80}}/>}
        ListEmptyComponent={<Empty icon={MessageCircle} title={t(filter?'messages.noConversationFound':'messages.noConversation')} hint={t('messages.noConversationHint')}>
          <Action compact label={t('messages.new')} onPress={openSearch} icon={SquarePen}/>
        </Empty>}/>}
  </View>;
}
