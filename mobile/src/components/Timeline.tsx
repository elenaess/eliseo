import React, {useCallback, useEffect, useMemo, useState, useRef} from 'react';
import {Orbit, useStill} from './Motion';
import {Animated, Easing, FlatList, View, type FlatListProps} from 'react-native';
import {Text} from './Typography';
import {useIsFocused, useScrollToTop} from '@react-navigation/native';
import {CloudOff, Feather} from 'lucide-react-native';
import {t, useI18nVersion} from '../i18n';
import {listenToMediaPosts, type EliseoMediaPost} from '../services/media';
import {listenToComments, listenToPostLikes} from '../services/feed';
import {auth, type EliseoUser} from '../services/firebase';
import {postLinks} from '../services/postLinks';
import {Action, Empty, ui, usePlums} from './Plums';
import {PostCard, usePeople} from './PostCard';

const Card = React.memo(
  PostCard,
  (a, b) =>
    a.post === b.post &&
    a.active === b.active &&
    a.authors[a.post.authorId] === b.authors[b.post.authorId] &&
    a.authors[a.post.repostAuthorId || ''] === b.authors[b.post.repostAuthorId || '']
);
type Props = {
  header?: React.ReactElement;
  profile?: EliseoUser;
  mode: 'latest' | 'popular' | 'media';
  query?: string;
  reset?: number;
  create?: () => void;
};
function TimelineView({header, profile, mode, query = '', reset, create}: Props) {
  useI18nVersion();
  const focused = useIsFocused(),
    p = usePlums(),
    uid = auth.currentUser?.uid || '';
  const [posts, setPosts] = useState<EliseoMediaPost[]>([]),
    [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const list = useRef<FlatList<EliseoMediaPost>>(null);
  useScrollToTop(list);
  const [onScreen, setOnScreen] = useState<Set<string>>(new Set());
  const visible = useCallback<NonNullable<FlatListProps<EliseoMediaPost>['onViewableItemsChanged']>>(
    ({viewableItems}) => {
      setOnScreen(new Set(viewableItems.map((v) => v.key)));
    },
    []
  );
  useEffect(() => {
    if (focused) list.current?.scrollToOffset({offset: 0, animated: false});
  }, [reset, mode, query]);
  useEffect(() => {
    setFailed(false);
    return listenToMediaPosts(
      (data) => {
        setPosts(
          [...data].sort(
            (a, b) => (b.createdAt?.toMillis?.() ?? Infinity) - (a.createdAt?.toMillis?.() ?? Infinity)
          )
        );
        setLoading(false);
      },
      profile?.uid,
      () => {
        setLoading(false);
        setFailed(true);
      }
    );
  }, [profile?.uid, retry]);
  const authorIds = useMemo(
    () => posts.flatMap((x) => [x.authorId, x.repostAuthorId || '']).filter((id) => id !== profile?.uid),
    [posts, profile?.uid]
  );
  const people = usePeople(authorIds);
  const authors = useMemo(
    () => (profile ? {...people, [profile.uid]: profile} : people),
    [profile, people]
  );
  // Keep a brief grace period for fast reversals. Avoid tearing down the
  // ranking subscriptions in the same frame as a tab press.
  const [ranking, rank] = useState(false);
  useEffect(() => {
    if (focused && mode === 'popular') {
      rank(true);
      return;
    }
    if (!ranking) return;
    const timer = setTimeout(() => rank(false), 650);
    return () => clearTimeout(timer);
  }, [mode, focused, ranking]);
  const ids = useMemo(() => JSON.stringify(posts.map((x) => x.id)), [posts]);
  useEffect(() => {
    if (!ranking) return;
    const queue: string[] = JSON.parse(ids);
    const cancel: (() => void)[] = [];
    let batch: ReturnType<typeof setTimeout>, flush: ReturnType<typeof setTimeout> | undefined;
    let pending: Record<string, number> = {},
      closed = false;
    function subscribe() {
      for (const id of queue.splice(0, 4)) {
        let likes: number | undefined, comments: number | undefined;
        const update = () => {
          if (closed || likes === undefined || comments === undefined) return;
          pending[id] = likes + 2 * comments;
          if (!flush)
            flush = setTimeout(() => {
              const values = pending;
              pending = {};
              flush = undefined;
              setScores((old) =>
                Object.keys(values).some((k) => old[k] !== values[k]) ? {...old, ...values} : old
              );
            }, 110);
        };
        cancel.push(
          listenToPostLikes(id, uid, (n) => {
            likes = n;
            update();
          }),
          listenToComments(id, (items) => {
            comments = items.length;
            update();
          })
        );
      }
      if (queue.length) batch = setTimeout(subscribe, 30);
    }
    batch = setTimeout(subscribe, 90);
    return () => {
      closed = true;
      clearTimeout(batch);
      clearTimeout(flush);
      cancel.forEach((stop) => stop());
    };
  }, [ranking, ids, uid]);
  const media = useMemo(
    () => posts.filter((x) => x.imageUrl || x.richPost || postLinks(x.text).length),
    [posts]
  );
  const data = useMemo(() => {
    const key = query.toLowerCase().trim().replace(/^@/, '');
    const source = mode === 'media' ? media : posts;
    if (!key && mode !== 'popular') return source;
    const filtered = source.filter((x) => {
      return (
        !key ||
        [
          x.text,
          authors[x.authorId]?.socialName,
          authors[x.authorId]?.username,
          authors[x.repostAuthorId || '']?.username,
        ]
          .join(' ')
          .toLowerCase()
          .includes(key)
      );
    });
    if (mode === 'popular') filtered.sort((a, b) => (scores[b.id] || 0) - (scores[a.id] || 0));
    return filtered;
  }, [posts, media, authors, mode, query, scores]);
  const offset = useRef(new Animated.Value(0)).current,
    previous = useRef(mode),
    still = useStill();
  React.useLayoutEffect(() => {
    const tabs = ['latest', 'popular', 'media'];
    const direction = Math.sign(tabs.indexOf(mode) - tabs.indexOf(previous.current));
    previous.current = mode;
    offset.setValue(still ? 0 : direction * 52);
    if (still || !direction) return;
    const move = Animated.timing(offset, {
      toValue: 0,
      duration: 255,
      easing: Easing.bezier(0.22, 0.64, 0.25, 1),
      useNativeDriver: true,
      isInteraction: false,
    });
    move.start();
    return () => move.stop();
  }, [mode, offset, still]);
  const slide = {
    transform: [{translateX: offset}],
    opacity: offset.interpolate({inputRange: [-52, 0, 52], outputRange: [0.35, 1, 0.35]}),
  };
  return (
    <FlatList
      ref={list}
      style={ui.fill}
      data={data}
      keyExtractor={(x) => x.id}
      ListHeaderComponent={header}
      onViewableItemsChanged={visible}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      contentContainerStyle={{paddingBottom: 100}}
      keyboardDismissMode="on-drag"
      renderItem={({item}) => (
        <Animated.View style={slide}>
          <Card post={item} authors={authors} active={onScreen.has(item.id)} />
        </Animated.View>
      )}
      ListEmptyComponent={
        <Animated.View style={slide}>
          {loading ? (
            <View style={[ui.center, {margin: 40}]}>
              <Orbit />
            </View>
          ) : failed ? (
            <Empty icon={CloudOff} title={t('plums.failed')}>
              <Action
                secondary
                label={t('common.retry')}
                onPress={() => {
                  setLoading(true);
                  setRetry((v) => v + 1);
                }}
              />
            </Empty>
          ) : (
            <Empty icon={Feather} title={t(profile ? 'profile.emptyActivity' : 'feed.empty')}>
              {create && !query && mode === 'latest' && (
                <Action compact label={t('feed.createTitle')} onPress={create} />
              )}
            </Empty>
          )}
        </Animated.View>
      }
      ListFooterComponent={
        failed && data.length ? (
          <View style={ui.section}>
            <Text style={{color: p.muted}}>{t('plums.failed')}</Text>
          </View>
        ) : undefined
      }
    />
  );
}

export const Timeline = React.memo(TimelineView);
