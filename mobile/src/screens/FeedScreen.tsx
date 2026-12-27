import React, {useEffect, useState} from 'react';
import {useIsFocused} from '@react-navigation/native';
import {useStill} from '../components/Motion';
import {BackHandler, Keyboard, Animated, Pressable, View} from 'react-native';
import {Bell, X, Plus} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {MainTabParamList, RootStackParamList} from '../types/navigation';
import {MenuButton, IconButton, SearchBox, Sections, ui, usePlums} from '../components/Plums';
import {Timeline} from '../components/Timeline';
import {LogoMark} from '../components/LogoMark';
import {t, useI18nVersion} from '../i18n';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Feed'>,
  NativeStackScreenProps<RootStackParamList>
>;
export function FeedScreen({navigation, route}: Props) {
  useI18nVersion();
  const safe = useSafeAreaInsets(),
    p = usePlums();
  const [index, setIndex] = useState(0),
    [search, setSearch] = useState(false),
    [query, setQuery] = useState('');
  const deferred = React.useDeferredValue(index),
    filter = React.useDeferredValue(query);
  const focused = useIsFocused(),
    still = useStill();
  const v = React.useRef(new Animated.Value(0)).current;
  const [mounted, mount] = useState(false);
  const close = () => {
    Keyboard.dismiss();
    setSearch(false);
    setQuery('');
  };
  useEffect(() => {
    if (!search || !focused) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [search, focused]);
  React.useLayoutEffect(() => {
    if (search) mount(true);
    const a = Animated.timing(v, {
      toValue: search ? 1 : 0,
      duration: still ? 0 : 105,
      useNativeDriver: true,
    });
    a.start(({finished}) => {
      if (finished && !search) mount(false);
    });
    return () => a.stop();
  }, [search, still, v]);

  const create = React.useCallback(() => navigation.navigate('Compose'), [navigation]);
  const reset = route.params?.published;
  useEffect(() => {
    setIndex(0);
    setQuery('');
    setSearch(false);
  }, [reset]);
  return (
    <View style={[ui.fill, {backgroundColor: p.bg}]}>
      <View style={{paddingTop: safe.top + 6, backgroundColor: p.bg, overflow: 'hidden'}}>
        <View style={[ui.row, {justifyContent: 'space-between', paddingHorizontal: 15, minHeight: 54}]}>
          <MenuButton />
          <View style={[ui.fill, ui.center, {height: 54}]}>
            <Animated.View
              pointerEvents={search ? 'none' : 'auto'}
              style={{
                opacity: Animated.subtract(1, v),
                transform: [{scale: v.interpolate({inputRange: [0, 1], outputRange: [1, 0.52]})}],
              }}
            >
              <Pressable
                disabled={search}
                accessibilityRole="button"
                accessibilityLabel={t('feed.searchPosts')}
                onPress={() => setSearch(true)}
              >
                <LogoMark size={53} style={{tintColor: p.text}} />
              </Pressable>
            </Animated.View>
            {mounted && (
              <Animated.View
                pointerEvents={search ? 'auto' : 'none'}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  opacity: v,
                  transform: [{scaleX: v.interpolate({inputRange: [0, 1], outputRange: [0.2, 1]})}],
                }}
              >
                <SearchBox
                  autoFocus
                  placeholder={t('feed.searchPosts')}
                  value={query}
                  onChange={setQuery}
                />
              </Animated.View>
            )}
          </View>
          {search ? (
            <IconButton icon={X} label={t('common.close')} onPress={close} />
          ) : (
            <IconButton
              icon={Bell}
              label={t('plums.notifications')}
              onPress={() => navigation.navigate('Notifications')}
            />
          )}
        </View>
        <Sections
          items={[t('feed.forYou'), t('feed.trending'), t('plums.media')]}
          index={index}
          onChange={setIndex}
        />
      </View>
      <Timeline
        mode={deferred === 0 ? 'latest' : deferred === 1 ? 'popular' : 'media'}
        query={filter}
        reset={reset}
        create={create}
      />
      {!search && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('feed.createTitle')}
          onPress={() => navigation.navigate('Compose')}
          style={({pressed}) => [
            ui.center,
            {
              position: 'absolute',
              right: 19,
              bottom: 20,
              width: 57,
              height: 57,
              borderRadius: 29,
              backgroundColor: p.text,
              elevation: 4,
              transform: [{scale: pressed ? 0.91 : 1}],
            },
          ]}
        >
          <Plus color={p.bg} size={29} />
        </Pressable>
      )}
    </View>
  );
}
