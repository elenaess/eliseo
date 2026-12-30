import {rememberPost} from '../services/media';
import {LinkedText} from '../components/LinkedText';
import React, {useState, useEffect, useRef} from 'react';
import {Alert, Image, Keyboard, Pressable, Share, View, StyleSheet, FlatList} from 'react-native';
import {Text, TextInput} from './Typography';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Heart, MessageCircle, Repeat2, Send, Share2, Trash2, X} from 'lucide-react-native';
import {t, useI18nVersion, formatDate} from '../i18n';
import type {RootStackParamList} from '../types/navigation';
import {buildFileViewerParams, isSafeRemoteFileUrl} from '../recovered/v36/fileViewer';
import type {RecoveredRichPost} from '../recovered/v36/richFeed';
import {auth, resolvePerson, peekPerson, type EliseoUser} from '../services/firebase';
import {Participation} from './Participation';
import {
  createComment,
  deleteComment,
  deletePost,
  repostPost,
  togglePostLike,
  type EliseoComment,
} from '../services/feed';
import type {EliseoMediaPost} from '../services/media';
import {cachedTotals, totals, reaction, watchInvalidation} from '../services/engagement';
import {Avatar} from './Avatar';
import {StatusDot, normalizeEliseoStatus} from './StatusDot';
import {UserProfileTrigger} from './UserProfileTrigger';
import {ui, usePlums, IconButton} from './Plums';
import {Embeds} from './Embeds';

function richStyles(p: ReturnType<typeof usePlums>) {
  return StyleSheet.create({
    richCard: {...ui.card, backgroundColor: p.bg, borderColor: p.border, padding: 15, gap: 7},
    richKicker: {color: p.accent, fontWeight: '700', fontSize: 13},
    richTitle: {...ui.heading, color: p.text},
    richOption: {...ui.row, padding: 10, backgroundColor: p.panel, borderRadius: 12},
    richOptionLetter: {color: p.accent, fontWeight: '700'},
    richOptionText: {...ui.fill, ...ui.body, color: p.text},
    richMeta: {...ui.hint, color: p.muted},
    richDescription: {...ui.body, color: p.textSoft},
  });
}
function RecoveredRichPostCard({
  post,
  id,
  active,
}: {
  post: RecoveredRichPost;
  id?: string;
  active: boolean;
}) {
  useI18nVersion();
  const styles = richStyles(usePlums());
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  if (post.kind === 'poll' || post.kind === 'quiz') {
    return (
      <View style={styles.richCard}>
        <Text style={styles.richKicker}>{t(post.kind === 'quiz' ? 'question.title' : 'poll.title')}</Text>
        <Text style={styles.richTitle}>{post.choiceQuestion}</Text>
        <Participation post={post} id={id} active={active} />
      </View>
    );
  }
  if (post.kind === 'file') {
    return (
      <Pressable
        style={styles.richCard}
        onPress={() =>
          navigation.navigate(
            'FileViewer',
            buildFileViewerParams({
              url: post.fileUrl,
              fileName: post.fileName,
              contentType: post.fileContentType,
            })
          )
        }
      >
        <Text style={styles.richKicker}>{t('posts.file')}</Text>
        <Text style={styles.richTitle} numberOfLines={2}>
          {post.fileName}
        </Text>
        <Text style={styles.richMeta}>{t('common.open')}</Text>
      </Pressable>
    );
  }
  if (post.kind === 'event') {
    const event = post.event;
    return (
      <View style={styles.richCard}>
        <Text style={styles.richKicker}>{t('event.event')}</Text>
        <Text style={styles.richTitle}>{event.title}</Text>
        <LinkedText style={styles.richDescription} text={event.description} />
        {!!event.startsAt && (
          <Text style={styles.richMeta}>
            {t('event.date') + ' / ' + t('event.time')}: {event.startsAt}
          </Text>
        )}
        {!!event.location && (
          <LinkedText style={styles.richMeta} text={t('event.location') + ' · ' + event.location} />
        )}
        <Participation post={post} id={id} active={active} />
        {!!event.organizer && (
          <Text style={styles.richMeta}>
            {t('event.organizer')}: {event.organizer}
          </Text>
        )}
      </View>
    );
  }
  const opportunity = post.opportunity;
  return (
    <View style={styles.richCard}>
      <Text style={styles.richKicker}>{t('opportunity.title')}</Text>
      <Text style={styles.richTitle}>{opportunity.name}</Text>
      <Text style={styles.richDescription}>{opportunity.description}</Text>
      {!!opportunity.opportunityType && (
        <Text style={styles.richMeta}>
          {t('opportunity.type')}: {opportunity.opportunityType}
        </Text>
      )}
      {!!opportunity.locationMode && (
        <Text style={styles.richMeta}>
          {t('opportunity.location')}: {opportunity.locationMode}
          {opportunity.location ? ' · ' + opportunity.location : ''}
        </Text>
      )}
      {!!opportunity.contractor && (
        <Text style={styles.richMeta}>
          {t('opportunity.contractor')}: {opportunity.contractor}
        </Text>
      )}
      {opportunity.voluntary ? (
        <Text style={styles.richMeta}>{t('opportunity.volunteer')}</Text>
      ) : (
        !!opportunity.compensation && <Text style={styles.richMeta}>{opportunity.compensation}</Text>
      )}
    </View>
  );
}

export function postTime(stamp: any) {
  const d = stamp?.toDate?.();
  if (!d) return t('common.now');
  const age = Math.max(0, (Date.now() - d.getTime()) / 60000);
  if (age < 1) return t('common.now');
  if (age < 60) return Math.floor(age) + ' min';
  if (age < 1440) return Math.floor(age / 60) + ' h';
  return formatDate(d, {
    day: 'numeric',
    month: 'short',
    ...(new Date().getFullYear() !== d.getFullYear() ? {year: 'numeric'} : {}),
  });
}
export function usePeople(ids: string[]) {
  const [people, set] = useState<Record<string, EliseoUser>>({});
  const key = React.useMemo(() => JSON.stringify([...new Set(ids.filter(Boolean))].sort()), [ids]);
  useEffect(() => {
    let closed = false;
    const queue = JSON.parse(key) as string[];
    const initial: Record<string, EliseoUser> = {};
    for (const id of queue) {
      const u = peekPerson(id);
      if (u) initial[id] = u;
    }
    set((old) => {
      if (!queue.length && !Object.keys(old).length) return old;
      for (const id of queue) if (!initial[id] && old[id]) initial[id] = old[id];
      const changed = Object.keys(initial).some((k) => old[k] !== initial[k]);
      if (Object.keys(old).length > 256) return initial;
      return changed ? {...old, ...initial} : old;
    });
    async function next() {
      while (queue.length && !closed) {
        const result = await Promise.all(
          queue.splice(0, 6).map((id) => resolvePerson(id).catch(() => null))
        );
        if (!closed)
          set((prev) => {
            const changed = result.filter((u): u is EliseoUser => !!u && prev[u.uid] !== u);
            return changed.length ? {...prev, ...Object.fromEntries(changed.map((u) => [u.uid, u]))} : prev;
          });
      }
    }
    void next();
    return () => {
      closed = true;
    };
  }, [key]);
  return people;
}
export function PostIdentity({person, stamp}: {person?: EliseoUser | null; stamp?: any}) {
  const p = usePlums(),
    name = person?.socialName || person?.username || t('plums.member');
  const status = normalizeEliseoStatus(person?.status);
  const statusLabel = status === 'online' ? 'Online' : status === 'busy' ? 'Ocupado' : 'Offline';
  return (
    <View style={[ui.row,{alignItems:'center',gap:11}]}>
      <Avatar name={name} uri={person?.avatar} size={50} />
      <View style={{flex: 1, gap: 4}}>
        <View style={{flexDirection:'row',alignItems:'baseline',gap:7,flexWrap:'wrap',
          paddingBottom:5,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.border}}>
          <Text numberOfLines={1} style={{color:p.text,fontWeight:'700',fontSize:14}}>{name}</Text>
          {!!person?.username&&<Text numberOfLines={1} style={{color:p.muted,fontSize:12,fontStyle:'italic',fontWeight:'400'}}>@{person.username}</Text>}
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
          <StatusDot status={status} size={9} borderColor={p.bg}/>
          <Text numberOfLines={1} style={{color:p.muted,fontSize:10,fontWeight:'500'}}>{statusLabel}</Text>
        </View>
        <Text numberOfLines={1} style={[ui.hint,{color:p.muted,fontSize:10}]}>
          {[person?.institutionTag,postTime(stamp)].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </View>
  );
}
export function Photo({uri, onOpen}: {uri: string; onOpen?: () => void}) {
  const p = usePlums();
  const ratio = 1.42;
  return (
    <Pressable
      disabled={!onOpen}
      onPress={onOpen}
      accessibilityLabel={t('common.image')}
      style={{backgroundColor: p.panel2, borderRadius: 0, overflow: 'hidden', marginHorizontal: -18}}
    >
      <Image
        source={{uri}}
        resizeMethod="resize"
        fadeDuration={90}
        resizeMode="cover"
        style={{width: '100%', aspectRatio: ratio}}
      />
    </Pressable>
  );
}
export function PostBody({
  post,
  preview,
  active,
}: {
  post: EliseoMediaPost;
  preview?: boolean;
  active: boolean;
}) {
  const p = usePlums(),
    nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <>
      {!!post.text && (
        <LinkedText selectable style={{fontSize: 16, lineHeight: 23, color: p.text}} text={post.text} />
      )}
      {post.richPost && (
        <RecoveredRichPostCard post={post.richPost} id={preview ? undefined : post.id} active={active} />
      )}
      {!!post.imageUrl && (
        <Photo
          uri={post.imageUrl}
          onOpen={
            preview || !isSafeRemoteFileUrl(post.imageUrl)
              ? undefined
              : () =>
                  nav.navigate(
                    'FileViewer',
                    buildFileViewerParams({
                      url: post.imageUrl!,
                      fileName: 'image.jpg',
                      contentType: 'image/jpeg',
                      title: t('common.image'),
                    })
                  )
          }
        />
      )}
      <Embeds text={post.text} active={active} />
    </>
  );
}
export function Comments({
  post,
  items,
  header,
}: {
  post: EliseoMediaPost;
  items: EliseoComment[];
  header?: React.ReactElement;
}) {
  const uid = auth.currentUser?.uid || '',
    p = usePlums();
  const ids = React.useMemo(() => items.map((x) => x.authorId), [items]);
  const people = usePeople(ids);
  const [replying, setReplying] = useState<EliseoComment | null>(null);
  const roots = items.filter((item) => !item.parentId);
  const children = (id: string) => items.filter((item) => item.parentId === id);
  const authorLabel = (id: string) => {
    const person = people[id];
    return person?.username ? '@' + person.username : person?.socialName || 'usuário';
  };
  const remove = (item: EliseoComment) => Alert.alert(t('plums.deleteComment'), undefined, [
    {text: t('common.cancel')},
    {text: t('common.delete'), style: 'destructive', onPress: () =>
      void deleteComment(post.id, item.id, uid).catch(() => Alert.alert(t('plums.failed')))},
  ]);
  const renderComment = (item: EliseoComment, nested = false) => (
    <View key={item.id} style={[ui.row, {alignItems:'flex-start', gap:9, marginLeft:nested?39:0}]}>
      {!nested && <UserProfileTrigger uid={item.authorId}>
        <Avatar size={31} name={people[item.authorId]?.username || 'P'} uri={people[item.authorId]?.avatar}/>
      </UserProfileTrigger>}
      <View style={[ui.fill,{gap:4}]}>
        <View style={[ui.row,{gap:7,flexWrap:'wrap'}]}>
          <Text style={{fontWeight:'700',color:p.text}}>
            {people[item.authorId]?.socialName || people[item.authorId]?.username || t('plums.member')}
          </Text>
          {!!people[item.authorId]?.username && <Text style={{fontSize:11,fontStyle:'italic',fontWeight:'300',color:p.muted}}>@{people[item.authorId].username}</Text>}
        </View>
        <LinkedText style={[ui.body,{color:p.textSoft}]} text={item.text}/>
        <Pressable accessibilityRole="button" onPress={()=>setReplying(item)} hitSlop={8} style={{alignSelf:'flex-start',paddingVertical:3}}>
          <Text style={{fontSize:12,color:p.muted,fontWeight:'600'}}>Responder</Text>
        </Pressable>
      </View>
      {uid===item.authorId && <IconButton plain label={t('common.delete')} icon={Trash2} onPress={()=>remove(item)}/>}
    </View>
  );
  return (
    <View style={[ui.fill,{gap:12}]}>
      <FlatList
        data={roots}
        ListHeaderComponent={header}
        maintainVisibleContentPosition={{minIndexForVisible:1}}
        initialNumToRender={10}
        windowSize={7}
        maxToRenderPerBatch={5}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item)=>item.id}
        contentContainerStyle={{gap:14}}
        renderItem={({item})=>(
          <View style={{gap:10}}>
            {renderComment(item)}
            {children(item.id).map((child)=>renderComment(child,true))}
          </View>
        )}
      />
      <Reply post={post} target={replying} targetName={replying?authorLabel(replying.authorId):''} onCancel={()=>setReplying(null)}/>
    </View>
  );
}
function Reply({post,target,targetName,onCancel}:{post:EliseoMediaPost;target:EliseoComment|null;targetName:string;onCancel:()=>void}) {
  const uid=auth.currentUser?.uid||'',p=usePlums();
  const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false);
  async function submit(){
    if(!uid||!draft.trim()||busy)return;
    setBusy(true);
    try{
      const parentId=target?(target.parentId||target.id):undefined;
      await createComment(post.id,uid,draft,parentId);
      setDraft('');onCancel();Keyboard.dismiss();
    }catch{Alert.alert(t('plums.failed'))}
    finally{setBusy(false)}
  }
  return (
    <View style={{gap:7}}>
      {!!target&&<View style={{flexDirection:'row',alignItems:'center',backgroundColor:p.panel,borderLeftWidth:2,borderLeftColor:p.accent,borderRadius:0,padding:9}}>
        <View style={{flex:1,gap:2}}>
          <Text style={{color:p.accent,fontSize:12}}>Respondendo a {targetName}</Text>
          <Text numberOfLines={1} style={{color:p.muted,fontSize:13}}>{target.text}</Text>
        </View>
        <IconButton plain icon={X} label="Cancelar resposta" onPress={onCancel}/>
      </View>}
      <View style={[ui.field,{paddingRight:4,backgroundColor:p.bg,borderColor:p.field}]}>
        <TextInput style={[ui.input,{color:p.text}]} maxLength={500} editable={!busy}
          placeholder={target?'Escreva sua resposta':'Comente nesta publicação'} placeholderTextColor={p.muted}
          value={draft} onChangeText={setDraft} onSubmitEditing={submit}/>
        <IconButton icon={Send} label={t('common.send')} active disabled={!draft.trim()||busy} onPress={submit}/>
      </View>
    </View>
  );
}
export function PostCard({
  post,
  authors,
  active,
  detail,
  onComments,
}: {
  detail?: boolean;
  onComments?: () => void;
  post: EliseoMediaPost;
  authors: Record<string, EliseoUser>;
  active: boolean;
}) {
  const p = usePlums(),
    uid = auth.currentUser?.uid || '',
    owner = post.repostAuthorId || post.authorId;
  const [likes, setLikes] = useState(() => cachedTotals(post.id)?.likes),
    [liked, setLiked] = useState(false),
    [shares, setShares] = useState<number>();
  const [comments, setComments] = useState(() => cachedTotals(post.id)?.comments);
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const openPost = (comments = false) => {
    rememberPost(post);
    nav.navigate('Thread', {postId: post.id, comments});
  };
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!uid || !active) return;
    let revision = 0;
    function refresh() {
      const token = ++revision;
      totals(post.id)
        .then((v) => {
          if (token === revision) {
            setLikes(v.likes);
            setComments(v.comments);
          }
        })
        .catch(() => {});
      reaction(post.id, post.repostOf || post.id, !!post.richPost)
        .then((v) => {
          if (token === revision) {
            setShares(v.shares);
            setLiked(v.liked);
          }
        })
        .catch(() => {});
    }
    const off = watchInvalidation(post.id, refresh);
    const timer = setTimeout(refresh, detail ? 0 : 100);
    const interval = setInterval(refresh, 60000);
    return () => {
      revision++;
      clearTimeout(timer);
      clearInterval(interval);
      off();
    };
  }, [uid, post.id, post.repostOf, active, detail, post.richPost]);
  async function run(action: () => Promise<unknown>) {
    if (waiting || !uid) return;
    setWaiting(true);
    try {
      await action();
    } catch {
      Alert.alert(t('plums.failed'));
    } finally {
      setWaiting(false);
    }
  }
  const heart = liked ? p.danger : p.muted;
  return (
    <View
      style={[
        ui.section,
        {backgroundColor: p.bg, borderBottomWidth: 0.5, borderColor: p.border, gap: 12, paddingBottom: 12},
      ]}
    >
      {!!post.repostOf && (
        <View style={ui.row}>
          <Repeat2 color={p.accent} size={16} />
          <Text numberOfLines={1} style={[ui.hint, {color: p.muted}]}>
            {authors[post.authorId]?.username} {t('feed.reposted')}
          </Text>
        </View>
      )}
      <View style={ui.row}>
        <UserProfileTrigger style={ui.fill} uid={owner}>
          <PostIdentity person={authors[owner]} stamp={post.createdAt} />
        </UserProfileTrigger>
        {uid === post.authorId && (
          <Pressable
            accessibilityLabel={t('feed.deleteTitle')}
            hitSlop={12}
            disabled={waiting}
            onPress={() =>
              Alert.alert(t('feed.deleteTitle'), t('feed.deleteBody'), [
                {text: t('common.cancel')},
                {
                  text: t('common.delete'),
                  style: 'destructive',
                  onPress: () => void run(() => deletePost(post.id, uid)),
                },
              ])
            }
          >
            <Trash2 size={17} color={p.muted} />
          </Pressable>
        )}
      </View>
      {detail ? (
        <PostBody post={post} active={active} />
      ) : (
        <Pressable accessible={false} onPress={() => openPost()}>
          <PostBody post={post} active={active} />
        </Pressable>
      )}
      <View style={[ui.row, {justifyContent: 'space-between', paddingHorizontal: 4, minHeight: 37}]}>
        <Pressable
          hitSlop={9}
          style={ui.row}
          disabled={waiting}
          accessibilityRole="button"
          accessibilityState={{selected: liked}}
          accessibilityLabel={t('plums.like')}
          onPress={() => run(() => togglePostLike(post.id, uid))}
        >
          <Heart color={heart} fill={liked ? heart : 'transparent'} size={20} />
          <Text style={{color: heart}}>{likes ?? '–'}</Text>
        </Pressable>
        <Pressable
          hitSlop={9}
          style={ui.row}
          accessibilityLabel={t('plums.comments')}
          onPress={() => (onComments ? onComments() : openPost(true))}
        >
          <MessageCircle color={p.muted} size={20} />
          <Text style={{color: p.muted}}>{comments ?? '–'}</Text>
        </Pressable>
        {!post.richPost && (
          <Pressable
            hitSlop={9}
            style={ui.row}
            accessibilityLabel={t('plums.repost')}
            disabled={waiting}
            onPress={() =>
              Alert.alert(t('plums.repostQuestion'), undefined, [
                {text: t('common.cancel')},
                {
                  text: t('plums.repost'),
                  onPress: () => void run(() => repostPost({...post, createdAt: post.createdAt}, uid)),
                },
              ])
            }
          >
            <Repeat2 color={p.muted} size={21} />
            <Text style={{color: p.muted}}>{shares ?? '–'}</Text>
          </Pressable>
        )}
        <Pressable
          hitSlop={9}
          accessibilityLabel={t('plums.share')}
          onPress={() =>
            run(() =>
              Share.share({
                message:
                  [post.text, post.imageUrl, post.richPost?.kind === 'file' ? post.richPost.fileUrl : '']
                    .filter(Boolean)
                    .join('\n') || 'Plums',
              })
            )
          }
        >
          <Share2 size={19} color={p.muted} />
        </Pressable>
      </View>
    </View>
  );
}
