import {useLiveScreen, usePageActivity} from '../components/useStill';
import {Orbit} from '../components/Motion';
import {usePeople} from '../components/PostCard';
import {type PageHandle} from '../services/pages';
import {dispatchMessage, discard, outboxVersion, subscribeOutbox, failedMessages} from '../services/outbox';
import {LinkedText} from '../components/LinkedText';
import {buildFileViewerParams, isSafeRemoteFileUrl} from '../recovered/v36/fileViewer';
import {Alert} from 'react-native';
import type {MessageReply} from '../services/media';
import {IconButton, ui, usePlums} from '../components/Plums';
import {t, useI18nVersion} from '../i18n';
import React, {useEffect, useMemo, useState} from 'react';

import {useRef} from 'react';

import {Animated, Pressable, FlatList, Image, KeyboardAvoidingView, Platform, StyleSheet, View, PanResponder} from 'react-native';
import {Text, TextInput} from '../components/Typography';

import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {ArrowLeft, Image as ImageIcon, Phone, Send, Video, CircleDollarSign, X} from 'lucide-react-native';

import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {Avatar} from '../components/Avatar';

import {PixPanel} from '../components/PixPanel';

import type {PixPanelContext} from '../components/PixPanel';

import {UserProfileTrigger} from '../components/UserProfileTrigger';

import {
  auth,
  EliseoUser,
  peekPerson,
  listenToUserProfile,
  markConversationRead,
} from '../services/firebase';

import {
  EliseoMediaMessage,
  chatPages,
  recentMessages,
  newMessageId,
  pickSingleImage,
} from '../services/media';

import {uploadChatImage, uploadCommunityImage} from '../services/storage';

import {createPixRequest, getServerPixMemberByUsername, parsePixAmount} from '../services/pix';

import {listenToDmCallPresence, makeDmCallRoomId} from '../services/calls';

import type {EliseoCallPresence} from '../services/calls';

import {markServerChannelRead} from '../services/notifications';

import {colors, radii, spacing} from '../theme';

import type {RootStackParamList} from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

function formatTime(timestamp: any) {
  const date = timestamp?.toDate?.();

  if (!date) {
    return 'agora';
  }

  return date.toLocaleTimeString(
    'pt-BR',

    {
      hour: '2-digit',

      minute: '2-digit',
    }
  );
}

class ChatBoundary extends React.Component<React.PropsWithChildren<{back: () => void}>> {
  state = {failed: false};
  static getDerivedStateFromError() {
    return {failed: true};
  }
  componentDidCatch(error: Error) {
    console.warn('[Plums chat]', error.name, error.stack?.split('\n').slice(1, 4));
  }
  render() {
    return this.state.failed ? (
      <View style={[ui.fill, ui.center, {backgroundColor: colors.bg, gap: 18}]}>
        <Text style={{color: colors.text}}>Não foi possível abrir a conversa.</Text>
        <Pressable onPress={this.props.back} style={ui.button}>
          <Text style={{color: colors.blue}}>Voltar às conversas</Text>
        </Pressable>
      </View>
    ) : (
      this.props.children
    );
  }
}
export function ChatScreen(props: Props) {
  const {conversationId, channelId, serverId} = props.route.params;
  const valid = (v?: string) => typeof v === 'string' && v.length > 0 && !v.includes('/');
  const ok = serverId || channelId ? valid(serverId) && valid(channelId) : valid(conversationId);
  const back = () => props.navigation.goBack();
  return (
    <ChatBoundary key={JSON.stringify([serverId, channelId, conversationId])} back={back}>
      {ok ? (
        <Conversation {...props} />
      ) : (
        <Pressable style={[ui.fill, ui.center]} onPress={back}>
          <Text style={{color: colors.blue}}>Conversa indisponível. Voltar</Text>
        </Pressable>
      )}
    </ChatBoundary>
  );
}
function Conversation({navigation, route}: Props) {
  const insets = useSafeAreaInsets();

  /* ELISEO_CHAT_UX */
  const [otherUser, setOtherUser] = useState<EliseoUser | null>(null);

  const [callPresence, setCallPresence] = useState<EliseoCallPresence | null>(null);

  const [pixOpen, setPixOpen] = useState(false);
  const [reply, setReply] = useState<MessageReply>();
  const selectReply = React.useCallback((item: EliseoMediaMessage) => {
    setReply({id: item.id, senderId: item.senderId, text: (item.text || "Foto").slice(0, 240)});
  }, []);
  const clearReply = React.useCallback(() => setReply(undefined), []);

  const serverId = route.params.serverId;

  const channelId = route.params.channelId;

  const otherUid = route.params.otherUid;

  const isChannel = !!serverId && !!channelId;

  const pixContext = useMemo<PixPanelContext | null>(() => {
    if (isChannel && serverId && channelId) {
      return {
        type: 'server',
        serverId,
        channelId,
      };
    }

    if (!isChannel && otherUser) {
      return {
        type: 'dm',
        conversationId: route.params.conversationId,
        target: otherUser,
      };
    }

    return null;
  }, [isChannel, serverId, channelId, otherUser, route.params.conversationId]);

  const currentUid = auth.currentUser?.uid ?? '';

  const live = useLiveScreen();
  const lastRead = useRef('');
  const messageListRef = useRef<FlatList<EliseoMediaMessage>>(null);
  const [messages, update] = useState(() => recentMessages(currentUid, route.params));
  const [loading, load] = useState(!messages.length),
    [failed, fail] = useState(false);
  const [hasMore, more] = useState(false),
    [paging, page] = useState(false),
    [retry, refresh] = useState(0);
  const [atEnd, follow] = useState(true);
  const [newer, unread] = useState(false);
  const dragged = useRef(false);
  const [visibleLast, visible] = useState('');
  const pager = useRef<PageHandle | null>(null);
  const newest = messages[messages.length - 1];
  const firstId = useRef(newest?.id);
  const [visibleAuthors, showAuthors] = useState<string[]>([]);
  const authorIds = useMemo(() => (isChannel ? visibleAuthors : []), [visibleAuthors, isChannel]);
  const authors = usePeople(authorIds);
  const latest = React.useCallback(() => {
    messageListRef.current?.scrollToOffset({offset: 0, animated: true});
  }, []);
  const viewable = React.useCallback(
    ({viewableItems}: {viewableItems: Array<{index?: number | null; item: EliseoMediaMessage}>}) => {
      visible(viewableItems.find((row) => row.index === 0)?.item.id || '');
      const ids = Array.from(new Set(viewableItems.map((row) => row.item.senderId))).sort();
      showAuthors((prev) =>
        prev.length === ids.length && prev.every((v, i) => ids[i] === v) ? prev : ids
      );
    },
    []
  );
  useEffect(() => {
    if (!currentUid) return;
    const source = chatPages(currentUid, route.params, (state) => {
      update(state.items);
      page(state.loading);
      more(state.more);
      fail(!!state.error);
      load(false);
    });
    pager.current = source;
    return () => {
      source.stop();
      pager.current = null;
    };
  }, [route.params, currentUid, retry]);
  usePageActivity(pager, live, retry);
  useEffect(() => {
    if (!newest) return;
    if (atEnd) unread(false);
    else if (firstId.current && newest.id !== firstId.current) unread(true);
    firstId.current = newest.id;
    if (
      !live ||
      !atEnd ||
      visibleLast !== newest.id ||
      newest.pending ||
      !newest.createdAt ||
      newest.id === lastRead.current ||
      newest.senderId === currentUid
    )
      return;
    const timer = setTimeout(() => {
      lastRead.current = newest.id;
      const action =
        serverId && channelId
          ? markServerChannelRead(currentUid, serverId, channelId)
          : markConversationRead(route.params.conversationId, currentUid);
      void action.catch(() => {
        if (lastRead.current === newest.id) lastRead.current = '';
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [newest, visibleLast, atEnd, live, route.params.conversationId, serverId, channelId, currentUid]);
  useEffect(() => {
    if (!live || isChannel || !otherUid) {
      return;
    }

    return listenToUserProfile(otherUid, setOtherUser);
  }, [live, isChannel, otherUid]);

  useEffect(() => {
    if (!live) return;
    if (isChannel) {
      setCallPresence(null);
      return;
    }
    return listenToDmCallPresence(route.params.conversationId, setCallPresence);
  }, [live, isChannel, serverId, channelId, route.params.conversationId]);

  function openCall(startWithVideo: boolean) {
    if (isChannel) return;
    const title = otherUser?.socialName || otherUser?.username || route.params.name;
    navigation.navigate('Call', {
      roomId: makeDmCallRoomId(route.params.conversationId),
      contextType: 'dm',
      conversationId: route.params.conversationId,
      title,
      startWithVideo,
    });
  }

  useI18nVersion();
  const p = usePlums();
  const reversed = useMemo(() => messages.slice().reverse(), [messages]);
  useEffect(() => {
    if (otherUid && !isChannel) {
      const known = peekPerson(otherUid);
      if (known) setOtherUser((old) => old || known);
    }
  }, [otherUid, isChannel]);
  const styles = React.useMemo(() => makeStyles(p), [p]);
  const name = isChannel
    ? route.params.name
    : otherUser?.socialName || otherUser?.username || route.params.name;
  const subtitle = callPresence?.active
    ? t('plums.inCall') + ' · ' + callPresence.participants.length
    : isChannel
    ? t('plums.channel')
    : t('plums.dm');
  return (
    <KeyboardAvoidingView
      style={{flex: 1, backgroundColor: p.bg}}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {isChannel ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top + 73,
            backgroundColor: p.panel,
            borderBottomColor: p.border,
            borderBottomWidth: 1,
          }}
        />
      ) : (
        <View style={{position:'absolute',top:0,left:0,right:0,height:insets.top+73,backgroundColor:p.bg}}/>
      )}
      <View
        style={[ui.row, {paddingTop: insets.top + 9, paddingHorizontal: 10, paddingBottom: 16, gap: 5}]}
      >
        <IconButton plain label={t('common.back')} icon={ArrowLeft} onPress={() => navigation.goBack()} />
        <UserProfileTrigger style={[ui.row, {flex: 1, gap: 9}]} uid={isChannel ? '' : otherUid || ''}>
          {isChannel ? (
            <View
              style={[
                ui.center,
                {width: 40, height: 40, borderRadius: 13, backgroundColor: p.light ? '#F9EACE' : '#493A29'},
              ]}
            >
              <Text style={{fontWeight: '700', fontSize: 24, color: p.light ? '#81531A' : '#FFCF89'}}>
                #
              </Text>
            </View>
          ) : (
            <Avatar name={name} uri={otherUser?.avatar} size={40} />
          )}
          <View style={{flex: 1, gap: 3}}>
            <Text numberOfLines={1} style={[ui.heading, {color: p.text}]}>
              {isChannel ? name.replace(/^#\s*/, '') : name}
            </Text>
            <Text numberOfLines={1} style={{fontSize: 12, color: p.textSoft}}>
              {subtitle}
            </Text>
          </View>
        </UserProfileTrigger>
        {!isChannel && (
          <>
            <IconButton
              icon={Phone}
              label={t('plums.call')}
              active={!!callPresence?.active}
              onPress={() => openCall(false)}
            />
            <IconButton icon={Video} label={t('plums.videoCall')} onPress={() => openCall(true)} />
          </>
        )}
      </View>
      <FlatList
        ref={messageListRef}
        inverted
        data={reversed}
        keyExtractor={messageKey}
        maintainVisibleContentPosition={{minIndexForVisible: 0, autoscrollToTopThreshold: 60}}
        onViewableItemsChanged={viewable}
        onScrollBeginDrag={() => {
          dragged.current = true;
        }}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (live && dragged.current && hasMore && !paging && !failed) {
            dragged.current = false;
            pager.current?.more();
          }
        }}
        onScroll={(e) => follow(e.nativeEvent.contentOffset.y < 60)}
        scrollEventThrottle={64}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={13}
        maxToRenderPerBatch={7}
        windowSize={7}
        contentContainerStyle={styles.messages}
        ListFooterComponent={
          paging ? (
            <Orbit />
          ) : failed || hasMore ? (
            <Pressable
              onPress={() => (failed && !hasMore ? refresh((v) => v + 1) : pager.current?.more())}
              style={ui.button}
            >
              <Text style={{color: p.accent}}>{failed ? 'Tentar novamente' : 'Carregar anteriores'}</Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <Orbit />
          ) : failed ? undefined : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {isChannel ? 'Comece a conversa' : 'Envie a primeira mensagem'}
              </Text>

              <Text style={styles.emptyText}>
                {isChannel
                  ? 'Ainda não há mensagens neste canal.'
                  : `Sua conversa com ${otherUser?.username || route.params.name} começa aqui.`}
              </Text>
            </View>
          )
        }
        renderItem={({item, index}) => (
          <Bubble
            item={item}
            replyLabel={item.reply ? (item.reply.senderId===currentUid ? 'você' : '@'+(isChannel ? authors[item.reply.senderId]?.username || peekPerson(item.reply.senderId)?.username || route.params.name : otherUser?.username || name)) : ''}
            onReply={selectReply}
            previous={reversed[index + 1]}
            currentUid={currentUid}
            name={name}
            author={
              isChannel ? authors[item.senderId] || peekPerson(item.senderId) : otherUser || undefined
            }
            styles={styles}
            navigation={navigation}
            p={p}
          />
        )}
      />
      {newer && !atEnd && (
        <Pressable style={ui.button} onPress={latest}>
          <Text style={{color: p.accent}}>Novas mensagens ↓</Text>
        </Pressable>
      )}
      <Composer
        reply={reply}
        replyLabel={reply ? (reply.senderId===currentUid ? 'você' : '@'+(isChannel ? authors[reply.senderId]?.username || route.params.name : otherUser?.username || name)) : ''}
        clearReply={clearReply}
        route={route}
        pixContext={pixContext}
        pixOpen={pixOpen}
        setPixOpen={setPixOpen}
        currentUid={currentUid}
        latest={latest}
        styles={styles}
        p={p}
      />
      {pixOpen && pixContext && (
        <PixPanel
          visible={pixOpen}
          onClose={() => setPixOpen(false)}
          currentUid={currentUid}
          context={pixContext}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const messageKey = (item: EliseoMediaMessage) => item.id;
type Palette = ReturnType<typeof usePlums>;
type Styles = ReturnType<typeof makeStyles>;
const Bubble = React.memo(function Bubble({
  item,
  replyLabel,
  onReply,
  previous,
  currentUid,
  author,
  name,
  navigation,
  styles,
  p,
}: {
  item: EliseoMediaMessage;
  replyLabel: string;
  onReply: (item: EliseoMediaMessage) => void;
  previous?: EliseoMediaMessage;
  currentUid: string;
  author?: EliseoUser;
  name: string;
  navigation: Props['navigation'];
  styles: Styles;
  p: Palette;
}) {
  const elapsed = item.createdAt?.toMillis?.() - previous?.createdAt?.toMillis?.();
  const date = item.createdAt?.toDate?.() ?? new Date();
  const dayStart =
    !previous || date.toDateString() !== (previous.createdAt?.toDate?.() ?? new Date()).toDateString();
  const grouped = !dayStart && previous?.senderId === item.senderId && elapsed >= 0 && elapsed < 180000;
  const mine = item.senderId === currentUid;

  const authorName = mine ? 'Você' : author?.socialName || author?.username || name;
  const pull = React.useRef(new Animated.Value(0)).current;
  const swipe = React.useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !item.pending && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.25,
    onPanResponderMove: (_, g) => pull.setValue(Math.max(-64, Math.min(64, g.dx * 0.55))),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 48) {
        Animated.spring(pull,{toValue:g.dx>0?64:-64,useNativeDriver:true,speed:24,bounciness:3}).start(({finished})=>{
          if(finished)onReply(item);
          Animated.spring(pull,{toValue:0,useNativeDriver:true,speed:20,bounciness:7}).start();
        });
      } else {
        Animated.spring(pull,{toValue:0,useNativeDriver:true,speed:20,bounciness:7}).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(pull,{toValue:0,useNativeDriver:true,speed:20,bounciness:7}).start(),
  }), [item, onReply, pull]);

  return (
    <>
      <Animated.View {...swipe.panHandlers} style={{transform:[{translateX:pull},{scale:pull.interpolate({inputRange:[-64,0,64],outputRange:[.975,1,.975]})}]}}>
      <Pressable onLongPress={() => onReply(item)} delayLongPress={350} disabled={item.pending}
        accessibilityRole="button" accessibilityHint="Deslize ou toque e segure para responder">
      <View style={[styles.messageRow, mine && styles.messageRowMine, grouped && {marginTop: -5}]}>
        {!mine && grouped && <View style={{width: 32}} />}
        {!mine && !grouped && (
          <UserProfileTrigger uid={item.senderId}>
            {/* ELISEO_CHAT_PROFILE_TRIGGER */}
            <Avatar name={authorName} uri={author?.avatar} accent={colors.purple} size={32} />
          </UserProfileTrigger>
        )}

        <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
          {!mine && !grouped && <Text style={styles.author}>{authorName}</Text>}

          {!!item.reply && (
            <View style={{borderLeftWidth: 3, borderLeftColor: mine ? "#D1E8E4" : p.accent, paddingLeft: 8, marginBottom: 6}}>
              <Text style={{color: mine ? "#D1E8E4" : p.accent, fontSize: 12}}>Respondendo a {replyLabel}</Text>
              <Text numberOfLines={2} style={{color: mine ? "#FFFFFF" : p.textSoft, fontSize: 13}}>{item.reply.text}</Text>
            </View>
          )}
          {!!item.text && (
            <LinkedText
              mine={mine}
              text={item.text}
              style={[styles.messageText, mine && {color: '#FFFFFF'}]}
            />
          )}
          {!!item.mediaUrl && (
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel="Abrir foto"
              onPress={() => {
                const url = item.mediaUrl;
                if (!isSafeRemoteFileUrl(url)) {
                  Alert.alert('Foto indisponível');
                  return;
                }
                navigation.navigate(
                  'FileViewer',
                  buildFileViewerParams({
                    url,
                    fileName: 'foto.jpg',
                    contentType: 'image/jpeg',
                    title: 'Foto',
                  })
                );
              }}
            >
              <Image source={{uri: item.mediaUrl}} style={styles.messageImage} resizeMethod="resize" />
            </Pressable>
          )}

          <Text style={[styles.messageTime, mine && {color: '#D1E8E4'}]}>
            {item.pending ? 'Enviando…' : formatTime(item.createdAt)}
          </Text>
        </View>
      </View>
      </Pressable>
      </Animated.View>
      {dayStart && (
        <View style={{alignSelf: 'center', marginVertical: 12, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: p.panel}}>
          <Text style={[ui.hint, {color: p.textSoft}]}>
            {date.toLocaleDateString('pt-BR', {day: '2-digit', month: 'long', year: 'numeric'})}
          </Text>
        </View>
      )}
    </>
  );
});
function Composer({
  reply, replyLabel, clearReply,
  route,
  currentUid,
  p,
  styles,
  pixContext,
  pixOpen,
  setPixOpen,
  latest,
}: {
  reply?: MessageReply;
  replyLabel: string;
  clearReply: () => void;
  route: Props['route'];
  currentUid: string;
  p: Palette;
  styles: Styles;
  pixContext: PixPanelContext | null;
  pixOpen: boolean;
  setPixOpen: (v: boolean) => void;
  latest: () => void;
}) {
  const {serverId, channelId} = route.params;
  const isChannel = !!serverId && !!channelId,
    insets = useSafeAreaInsets();
  const lock = useRef(false);
  React.useSyncExternalStore(subscribeOutbox, outboxVersion, outboxVersion);
  const failures = failedMessages(currentUid, route.params);
  const [text, setText] = useState('');

  const [sending, setSending] = useState(false);

  const [selectedImage, setSelectedImage] = useState<Awaited<ReturnType<typeof pickSingleImage>>>(null);

  const [mediaError, setMediaError] = useState('');

  async function chooseImage() {
    if (sending) {
      return;
    }

    try {
      setMediaError('');

      const image = await pickSingleImage();

      if (image) {
        setSelectedImage(image);
      }
    } catch (caught) {
      setMediaError(caught instanceof Error ? caught.message : 'Não foi possível escolher a imagem.');
    }
  }

  async function send() {
    const clean = text.trim();

    if ((!clean && !selectedImage) || sending || lock.current || !currentUid) {
      return;
    }

    try {
      lock.current = true;
      setSending(true);
      setMediaError('');

      if (isChannel && serverId && channelId && !selectedImage && /^\.(pagar|cobrar)\b/i.test(clean)) {
        const match = clean.match(/^\.(pagar|cobrar)\s+@([a-z0-9._]+)\s+(.+)$/i);

        if (!match) {
          throw new Error('Use .pagar @usuario 25,50 ou .cobrar @usuario 25,50.');
        }

        const amountCents = parsePixAmount(match[3]);

        if (!amountCents) {
          throw new Error('Digite um valor PIX válido.');
        }

        const target = await getServerPixMemberByUsername(serverId, currentUid, match[2]);

        if (!target) {
          throw new Error('Usuário não encontrado neste servidor.');
        }

        await createPixRequest({
          initiatorId: currentUid,
          targetId: target.uid,
          action: match[1].toLowerCase() === 'pagar' ? 'pay' : 'charge',
          amountCents,
          contextType: 'server',
          serverId,
          channelId,
        });

        setText('');
        setPixOpen(true);
        return;
      }

      const id = newMessageId(route.params);
      const media = selectedImage
        ? await (isChannel ? uploadCommunityImage : uploadChatImage)(currentUid, selectedImage)
        : undefined;
      if (auth.currentUser?.uid !== currentUid) return;
      dispatchMessage({uid: currentUid, destination: route.params, id, text: clean, media, reply});
      clearReply();
      setText('');
      setSelectedImage(null);
      latest();
    } catch (caught) {
      setMediaError(caught instanceof Error ? caught.message : 'Não foi possível enviar.');
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  return (
    <>
      {failures.map((m) => (
        <View key={m.id} style={[ui.pad, ui.row]}>
          <Text style={[ui.fill, {color: p.danger}]} numberOfLines={1}>
            Falha no envio · {m.text || 'Foto'}
          </Text>
          <Pressable onPress={() => dispatchMessage(m)} style={ui.button}>
            <Text style={{color: p.accent}}>Reenviar</Text>
          </Pressable>
          <IconButton plain icon={X} label="Descartar" onPress={() => discard(m.id)} />
        </View>
      ))}
      <View
        style={[
          styles.composerWrap,

          {
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
        {!!reply && (
          <View style={[ui.row, {backgroundColor: p.panel, borderLeftWidth: 2, borderLeftColor: p.accent, padding: 8, marginBottom: 6, borderRadius: 0}]}>
            <View style={{flex: 1}}><Text style={{color: p.accent, fontSize: 12}}>Respondendo a {replyLabel}</Text><Text numberOfLines={2} style={{color: p.text}}>{reply.text}</Text></View>
            <IconButton plain icon={X} label="Cancelar resposta" onPress={clearReply}/>
          </View>
        )}
        {!!selectedImage && (
          <View style={styles.pendingMedia}>
            <Image
              source={{
                uri: selectedImage.uri,
              }}
              style={styles.pendingMediaImage}
            />

            <Pressable
              disabled={sending}
              onPress={() => setSelectedImage(null)}
              style={styles.pendingMediaRemove}
            >
              <View style={styles.pendingMediaRemoveInner}>
                <X size={15} color={colors.white} />
              </View>
            </Pressable>
          </View>
        )}

        {!!mediaError && (
          <Text numberOfLines={2} style={styles.mediaError}>
            {mediaError}
          </Text>
        )}

        <View style={styles.composer}>
          <Pressable
            disabled={sending}
            onPress={() => {
              void chooseImage();
            }}
            style={styles.composeAction}
          >
            <View style={styles.composeActionInner}>
              <ImageIcon size={20} color={p.muted} />
            </View>
          </Pressable>

          <Pressable
            disabled={sending || !pixContext}
            onPress={() => setPixOpen(true)}
            style={styles.composeAction}
          >
            <View style={[styles.composeActionInner, pixOpen && styles.composeActionActive]}>
              <CircleDollarSign size={20} color={pixOpen ? p.accent : p.muted} />
            </View>
          </Pressable>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={isChannel ? 'Mensagem no canal' : 'Mensagem'}
            placeholderTextColor={p.muted}
            style={styles.input}
            multiline
            editable={!sending}
          />

          <Pressable
            disabled={sending || (!text.trim() && !selectedImage)}
            onPress={send}
            style={styles.send}
          >
            <View style={styles.sendInner}>
              <Send size={19} color={colors.white} />
            </View>
          </Pressable>
        </View>
      </View>
    </>
  );
}
const makeStyles = (p: ReturnType<typeof usePlums>) =>
  StyleSheet.create({
    messages: {
      flexGrow: 1,

      justifyContent: 'flex-start',

      paddingHorizontal: spacing.md,

      paddingVertical: 16,

      gap: 8,
    },

    messageRow: {
      maxWidth: '86%',

      flexDirection: 'row',

      alignItems: 'flex-end',

      gap: 8,
    },

    messageRowMine: {
      alignSelf: 'flex-end',

      justifyContent: 'flex-end',
    },

    bubble: {
      maxWidth: '88%',

      paddingHorizontal: 13,

      paddingTop: 10,

      paddingBottom: 7,

      borderRadius: 21,
    },

    bubbleMine: {
      backgroundColor: p.light ? '#385A60' : '#325351',

      borderBottomRightRadius: 5,
    },

    bubbleOther: {
      borderWidth: 0,
      borderColor: p.border,
      backgroundColor: p.panel,

      borderBottomLeftRadius: 5,
    },

    author: {
      marginBottom: 4,

      color: p.accent,

      fontSize: 12,

      fontWeight: '700',
    },

    messageText: {
      color: p.text,

      fontSize: 16,

      lineHeight: 22,
    },

    messageImage: {
      width: 220,
      height: 220,

      maxWidth: '100%',

      marginTop: 7,

      backgroundColor: p.panel3,

      borderRadius: 13,

      resizeMode: 'cover',
    },

    messageTime: {
      marginTop: 2,

      alignSelf: 'flex-end',

      color: p.muted,

      fontSize: 12,
    },

    empty: {
      flex: 1,

      justifyContent: 'center',

      alignItems: 'center',

      paddingVertical: 60,

      paddingHorizontal: 30,
    },

    emptyTitle: {
      color: p.text,

      fontSize: 15,

      fontWeight: '700',
    },

    emptyText: {
      marginTop: 5,

      color: p.muted,

      fontSize: 12,

      textAlign: 'center',
    },

    composerWrap: {
      paddingHorizontal: 10,

      paddingTop: 6,

      backgroundColor: 'transparent',
    },

    pendingMedia: {
      position: 'relative',

      width: 112,
      height: 112,

      marginBottom: 7,
      marginLeft: 4,

      overflow: 'hidden',

      backgroundColor: p.panel,

      borderRadius: 15,
    },

    pendingMediaImage: {
      width: '100%',
      height: '100%',

      resizeMode: 'cover',
    },

    pendingMediaRemove: {
      position: 'absolute',

      top: 6,
      right: 6,

      width: 28,
      height: 28,
    },

    pendingMediaRemoveInner: {
      flex: 1,

      alignItems: 'center',
      justifyContent: 'center',

      backgroundColor: 'rgba(5,9,15,0.78)',

      borderRadius: 10,
    },

    mediaError: {
      marginBottom: 5,
      paddingHorizontal: 5,

      color: p.danger,

      fontSize: 12,
      lineHeight: 16,
    },

    composer: {
      borderWidth: 1,
      borderColor: p.field,
      minHeight: 54,

      flexDirection: 'row',

      alignItems: 'center',

      paddingHorizontal: 6,

      backgroundColor: p.panel,

      borderRadius: 28,
    },

    composeAction: {
      width: 40,
      height: 46,
    },

    composeActionInner: {
      flex: 1,

      alignItems: 'center',

      justifyContent: 'center',

      borderRadius: 12,
    },

    composeActionActive: {
      backgroundColor: p.wash,
    },

    input: {
      flex: 1,

      maxHeight: 110,

      color: p.text,

      fontSize: 16,

      paddingHorizontal: 8,

      paddingVertical: 10,
    },

    send: {
      width: 43,
      height: 43,
    },

    sendInner: {
      flex: 1,

      alignItems: 'center',

      justifyContent: 'center',

      backgroundColor: '#346360',

      borderRadius: 22,
    },
  });
