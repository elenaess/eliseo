import React, {useCallback, useEffect, useMemo, useState, useRef} from 'react';
import {Orbit, useStill} from './Motion';
import {Animated, Easing, FlatList, View, type FlatListProps} from 'react-native';
import {Text} from './Typography';
import {useScrollToTop} from '@react-navigation/native';
import {CloudOff, Feather} from 'lucide-react-native';
import {t, useI18nVersion} from '../i18n';
import {postPages, type EliseoMediaPost} from '../services/media';
import {totals, cachedTotals} from '../services/engagement';
import {sameKeys} from '../services/flow';
import type {PageHandle} from '../services/pages';
import {useLiveScreen, usePageActivity} from './useStill';
import {auth, type EliseoUser} from '../services/firebase';
import {postLinks} from '../services/postLinks';
import {Action, Empty, ui, usePlums} from './Plums';
import {PostCard, usePeople} from './PostCard';

const mediaFlags = new WeakMap<EliseoMediaPost, boolean>();
function isMedia(post: EliseoMediaPost) {
  const old = mediaFlags.get(post);
  if (old !== undefined) return old;
  const result = !!(post.imageUrl || post.richPost || postLinks(post.text).length);
  mediaFlags.set(post, result);
  return result;
}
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
  const focused = useLiveScreen(),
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
      const next = new Set(viewableItems.map((v) => v.key));
      setOnScreen((prev) => (sameKeys(prev, next) ? prev : next));
    },
    []
  );
  const pager = useRef<PageHandle | null>(null);
  const [paging, page] = useState(false),
    [hasMore, more] = useState(false);
  const positions = useRef<Record<string, number>>({});
  const key = mode + (query ? '#search' : '');
  const previousKey = useRef(key),
    lastReset = useRef(reset);
  React.useLayoutEffect(() => {
    if (lastReset.current !== reset) {
      positions.current = {};
      lastReset.current = reset;
    }
    if (previousKey.current !== key || query || reset !== undefined) {
      list.current?.scrollToOffset({offset: query ? 0 : positions.current[key] || 0, animated: false});
    }
    previousKey.current = key;
  }, [key, reset, query]);
  useEffect(() => {
    setFailed(false);
    const source = postPages((result) => {
      setPosts(result.items);
      setFailed(!!result.error);
      page(result.loading);
      more(result.more);
      setLoading(false);
    }, profile?.uid);
    pager.current = source;
    return () => {
      source.stop();
      pager.current = null;
    };
  }, [profile?.uid, retry]);
  usePageActivity(pager, focused, profile?.uid + ':' + retry);
  const authorIds = useMemo(
    () =>
      posts
        .filter((row, index) => query || index < 6 || onScreen.has(row.id))
        .flatMap((x) => [x.authorId, x.repostAuthorId || ''])
        .filter((id) => id !== profile?.uid),
    [posts, profile?.uid, query, onScreen]
  );
  const people = usePeople(authorIds);
  const authors = useMemo(
    () => (profile ? {...people, [profile.uid]: profile} : people),
    [profile, people]
  );
  // Rank the latest 50 posts. Server-side aggregate counts never transfer comment bodies.
  const ids = useMemo(() => JSON.stringify(posts.slice(0, 50).map((x) => x.id)), [posts]);
  const dragging = useRef(false),
    pending = useRef<Record<string, number> | null>(null);
  const settle = useCallback(() => {
    dragging.current = false;
    if (pending.current) {
      setScores(pending.current);
      pending.current = null;
    }
  }, []);
  useEffect(() => {
    if (!focused || mode !== 'popular') return;
    let alive = true;
    const keys = JSON.parse(ids) as string[];
    async function rank() {
      const scores: Record<string, number> = {};
      for (let i = 0; i < keys.length && alive; i += 3) {
        await Promise.all(
          keys.slice(i, i + 3).map(async (id) => {
            const value = await totals(id).catch(() => cachedTotals(id));
            if (value) scores[id] = value.likes + 2 * value.comments;
          })
        );
      }
      if (!alive) return;
      if (dragging.current) pending.current = scores;
      else setScores(scores);
    }
    void rank();
    return () => {
      alive = false;
      pending.current = null;
      dragging.current = false;
    };
  }, [focused, mode, ids]);
  const media = useMemo(() => posts.filter(isMedia), [posts]);
  const data = useMemo(() => {
    const key = query.toLowerCase().trim().replace(/^@/, '');
    const source = mode === 'media' ? media : mode === 'popular' ? posts.slice(0, 50) : posts;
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
    offset.setValue(still ? 0 : direction * 24);
    if (still || !direction) return;
    const move = Animated.timing(offset, {
      toValue: 0,
      duration: 150,
      easing: Easing.bezier(0.22, 0.64, 0.25, 1),
      useNativeDriver: true,
      isInteraction: false,
    });
    move.start();
    return () => move.stop();
  }, [mode, offset, still]);
  const slide = {
    transform: [{translateX: offset}],
  };
  const renderItem = useCallback(
    ({item}: {item: EliseoMediaPost}) => (
      <Card post={item} authors={authors} active={focused && onScreen.has(item.id)} />
    ),
    [authors, onScreen, focused]
  );
  const canPage = mode !== 'popular' && hasMore;
  return (
    <Animated.View style={[ui.fill, slide]}>
      <FlatList
        ref={list}
        style={ui.fill}
        data={data}
        keyExtractor={(x) => x.id}
        ListHeaderComponent={header}
        onViewableItemsChanged={visible}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={5}
        onScroll={({nativeEvent}) => {
          positions.current[key] = Math.max(0, nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={80}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onScrollEndDrag={settle}
        onMomentumScrollBegin={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={settle}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (focused && canPage && !failed && !paging && !query && mode === 'latest' && data.length)
            pager.current?.more();
        }}
        maxToRenderPerBatch={4}
        windowSize={7}
        contentContainerStyle={{paddingBottom: 100}}
        keyboardDismissMode="on-drag"
        renderItem={renderItem}
        ListEmptyComponent={
          <View>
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
          </View>
        }
        ListFooterComponent={
          paging ? (
            <Orbit />
          ) : canPage ? (
            <Action
              compact
              secondary
              label={failed ? 'Tentar novamente' : 'Carregar mais'}
              onPress={() => pager.current?.more()}
            />
          ) : failed && data.length ? (
            <View style={ui.section}>
              <Text style={{color: p.muted}}>{t('plums.failed')}</Text>
            </View>
          ) : undefined
        }
      />
    </Animated.View>
  );
}

export const Timeline = React.memo(TimelineView);
