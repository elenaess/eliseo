import {useWarmSubscription} from '../components/useStill';
import {Orbit} from "../components/Motion";
import {ChevronRight,Plus,UsersRound,LogIn,X} from 'lucide-react-native';
import {Header,SearchBox,Empty,Action,IconButton,ui,usePlums} from '../components/Plums';
import {Avatar} from '../components/Avatar';
import {t,useI18nVersion} from '../i18n';
import {KeyboardSheet as Modal} from '../components/KeyboardSheet';
import React, {
  useEffect,
  useState,
} from 'react';

import {Alert,Pressable,  FlatList,  View} from 'react-native';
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
  auth,
  createServer,
  EliseoServer,
  joinServerById,
  listenToUserServers,
} from '../services/firebase';

import type {
  MainTabParamList,
  RootStackParamList,
} from '../types/navigation';

type Props =
  CompositeScreenProps<
    BottomTabScreenProps<
      MainTabParamList,
      'Communities'
    >,
    NativeStackScreenProps<
      RootStackParamList
    >
  >;

export function CommunitiesScreen({
  navigation,
}: Props) {

  const [
    servers,
    setServers,
  ] =
    useState<
      EliseoServer[]
    >([]);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  const [
    joinOpen,
    setJoinOpen,
  ] =
    useState(false);

  const [
    serverName,
    setServerName,
  ] =
    useState('');

  const [
    joinId,
    setJoinId,
  ] =
    useState('');

  const [
    saving,
    setSaving,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState('');

  const warm=useWarmSubscription();
  useEffect(() => {
    if(!warm)return;
    const user =
      auth.currentUser;

    if (!user) {
      setLoading(false);
      return;
    }

    const unsubscribe =
      listenToUserServers(
        user.uid,
        incoming => {
          setServers(
            incoming,
          );

          setLoading(
            false,
          );
        },
      );

    return unsubscribe;
  }, [warm]);

  function openCreate() {
    setServerName('');
    setError('');
    setCreateOpen(true);
  }

  function openJoin() {
    setJoinId('');
    setError('');
    setJoinOpen(true);
  }

  function closeModals() {
    if (saving) {
      return;
    }

    setCreateOpen(false);
    setJoinOpen(false);
    setError('');
  }

  async function handleCreate() {
    const user =
      auth.currentUser;

    if (!user) {
      return;
    }

    try {
      setSaving(true);
      setError('');

      const serverId =
        await createServer(
          user.uid,
          serverName,
        );

      setCreateOpen(false);
      setServerName('');

      navigation.navigate(
        'Server',
        {
          serverId,
        },
      );
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : 'Não foi possível criar o servidor.';

      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleJoin() {
    const user =
      auth.currentUser;

    if (!user) {
      return;
    }

    try {
      setSaving(true);
      setError('');

      const server =
        await joinServerById(
          joinId,
          user.uid,
        );

      setJoinOpen(false);
      setJoinId('');

      navigation.navigate(
        'Server',
        {
          serverId:
            server.id,
        },
      );
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : 'Não foi possível entrar no servidor.';

      setError(message);
    } finally {
      setSaving(false);
    }
  }

  useI18nVersion();
  const p=usePlums(),[query,setQuery]=useState('');
  const term=React.useDeferredValue(query.toLowerCase().trim());
  const data=React.useMemo(()=>!term?servers:servers.filter(s=>s.name.toLowerCase().includes(term)),[servers,term]);
  return <View style={[ui.fill,{backgroundColor:p.bg}]}>
    <Header title={t('navigation.communities')} actions={<IconButton icon={Plus} label={t('navigation.communities')} active onPress={()=>Alert.alert(t('navigation.communities'),undefined,[
        {text:t('servers.createServer'),onPress:openCreate},{text:t('servers.joinServer'),onPress:openJoin},{text:t('common.cancel'),style:'cancel'}])}/>}>
      <SearchBox value={query} onChange={setQuery} placeholder={t('plums.findCommunity')}/>
    </Header>
    {loading?<View style={[ui.fill,ui.center]}><Orbit/></View>:
      <FlatList initialNumToRender={9} maxToRenderPerBatch={5} windowSize={7} data={data} keyExtractor={x=>x.id} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{gap:10,paddingHorizontal:15,paddingTop:5,paddingBottom:24}}
        renderItem={({item:s})=><Pressable accessibilityRole="button" onPress={()=>navigation.navigate('Server',{serverId:s.id})}
          style={({pressed})=>[ui.card,ui.row,{backgroundColor:pressed?p.wash:p.panel,borderColor:"transparent",padding:16,gap:14}]}>
          <Avatar name={s.name} uri={s.photo} size={52}/>
          <View style={{flex:1,gap:4}}>
            <Text numberOfLines={1} style={[ui.heading,{color:p.text}]}>{s.name}</Text>
            <Text style={[ui.hint,{color:p.muted}]}>{s.members.length} {t(s.members.length===1?'servers.member':'servers.members')}</Text>
          </View>
          <ChevronRight size={19} color={p.faint}/>
        </Pressable>}
        ListEmptyComponent={<Empty icon={UsersRound} title={t(query?'plums.noCommunity':'servers.noServer')} hint={t('servers.noServerHint')}>
          <Action compact icon={Plus} onPress={openCreate} label={t('servers.createServer')}/>
          <Action compact secondary icon={LogIn} onPress={openJoin} label={t('servers.joinServer')}/>
        </Empty>}/>}
    <Modal transparent visible={createOpen||joinOpen} onRequestClose={closeModals} animationType="slide">
      <View style={{flex:1,backgroundColor:'#09080699',justifyContent:'flex-end',padding:10}}>
        <View style={[ui.section,{backgroundColor:p.panel,borderRadius:28,paddingBottom:36}]}>
          <View style={ui.row}>
            <Text style={[ui.fill,ui.heading,{color:p.text}]}>{t(createOpen?'servers.createServer':'servers.joinServer')}</Text>
            <IconButton plain icon={X} label={t('common.close')} onPress={closeModals}/>
          </View>
          <TextInput autoFocus editable={!saving} autoCorrect={false} autoCapitalize={createOpen?'sentences':'none'}
            style={[ui.field,{backgroundColor:p.bg,borderColor:p.field,fontSize:16,color:p.text}]}
            value={createOpen?serverName:joinId} onChangeText={createOpen?setServerName:setJoinId}
            placeholder={t(createOpen?'servers.communityName':'servers.pasteId')} placeholderTextColor={p.muted}/>
          {!!error&&<Text style={{color:p.danger}}>{error}</Text>}
          <Action onPress={createOpen?handleCreate:handleJoin} busy={saving} disabled={!(createOpen?serverName:joinId).trim()}
            label={t(createOpen?'navigation.create':'servers.joinServer')}/>
        </View>
      </View>
    </Modal>
  </View>;
}
