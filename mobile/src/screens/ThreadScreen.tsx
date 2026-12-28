import {useLiveScreen, useWarmSubscription} from '../components/useStill';
import React, {useEffect, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowLeft} from 'lucide-react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {PostCard, Comments, usePeople} from '../components/PostCard';
import {Action, Header, IconButton, Sections, ui, usePlums} from '../components/Plums';
import {Text} from '../components/Typography';
import {Orbit} from '../components/Motion';
import {postPreview, listenToPost, type EliseoMediaPost} from '../services/media';
import type {Page, PageHandle} from '../services/pages';
import {commentPages, type EliseoComment} from '../services/feed';

export function ThreadScreen({navigation, route}: NativeStackScreenProps<RootStackParamList, 'Thread'>) {
  const live = useLiveScreen();
  const p = usePlums(),
    safe = useSafeAreaInsets(),
    id = route.params.postId;
  const [index, select] = useState(route.params.comments ? 1 : 0);
  const [post, setPost] = useState<EliseoMediaPost | null | undefined>(() => postPreview(id));
  const [page, set] = useState<Page<EliseoComment>>({items: [], loading: true, more: false});
  const pager = React.useRef<PageHandle | null>(null);
  const [retry, again] = useState(0);
  const comments = page.items;
  const people = usePeople(post ? [post.authorId, post.repostAuthorId || ''] : []);
  const warm = useWarmSubscription();
  useEffect(() => {
    if (warm) return listenToPost(id, setPost);
  }, [id, warm]);
  useEffect(() => {
    if (index !== 1 || !live || !post) return;
    const source = commentPages(id, set);
    pager.current = source;
    return () => {
      source.stop();
      pager.current = null;
    };
  }, [id, index, live, !!post, retry]);
  return (
    <View style={[ui.fill, {backgroundColor: p.panel}]}>
      <Header
        title="Publicação"
        leading={<IconButton plain icon={ArrowLeft} label="Voltar" onPress={() => navigation.goBack()} />}
      />
      <Sections items={['Post', 'Comentários']} index={index} onChange={select} />

      {post === undefined ? (
        <View style={[ui.center, ui.section]}>
          <Orbit />
        </View>
      ) : !post ? (
        <Text style={[ui.section, {color: p.muted}]}>Publicação indisponível.</Text>
      ) : index === 0 ? (
        <ScrollView contentContainerStyle={{paddingBottom: safe.bottom + 24}}>
          <PostCard detail post={post} active={live} authors={people} onComments={() => select(1)} />
        </ScrollView>
      ) : (
        <View style={[ui.fill, ui.section, {gap: 12, paddingBottom: safe.bottom + 12}]}>
          <Text numberOfLines={3} style={[ui.body, {color: p.muted}]}>
            {post.text || 'Publicação com mídia'}
          </Text>
          {!page.loading && !page.error && !comments.length && (
            <Text style={[ui.heading, {color: p.text}]}>Deixe o primeiro comentário</Text>
          )}
          <Comments
            post={post}
            items={comments}
            header={
              page.loading ? (
                <Orbit />
              ) : page.error || page.more ? (
                <Action
                  compact
                  secondary
                  label={page.error ? 'Tentar novamente' : 'Comentários anteriores'}
                  onPress={() => (page.more ? pager.current?.more() : again((v) => v + 1))}
                />
              ) : undefined
            }
          />
        </View>
      )}
    </View>
  );
}
