import React from 'react';
import {Animated, Easing, Keyboard, Pressable, View} from 'react-native';
import {useForeground} from './useStill';
import {Orbit, useStill} from './Motion';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {House, UsersRound, Plus, MessageCircle, UserRound} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import {t, useI18nVersion} from '../i18n';
import {ui, usePlums, purple} from './Plums';

const Pearl = React.memo(Orbit);
const items = {
  Feed: [House, 'home'],
  Communities: [UsersRound, 'communities'],
  Nano: [Plus, 'create'],
  Messages: [MessageCircle, 'messages'],
  Profile: [UserRound, 'profile'],
} as const;

export function AnimatedTabBar({state, navigation}: BottomTabBarProps) {
  useI18nVersion();
  const p = usePlums(),
    insets = useSafeAreaInsets();
  const foreground = useForeground();
  const warmed = React.useRef(new Set<string>());
  React.useEffect(() => {
    const {requestIdleCallback, cancelIdleCallback} = globalThis as typeof globalThis & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (
      !foreground ||
      typeof requestIdleCallback !== 'function' ||
      typeof cancelIdleCallback !== 'function'
    )
      return;
    const next = ['Messages', 'Communities', 'Nano', 'Profile'].find((name) => {
      const r = state.routes.find((route) => route.name === name);
      return (
        r && !warmed.current.has(name) && !state.history.some((h) => h.type === 'route' && h.key === r.key)
      );
    });
    if (!next) return;
    let job: number | undefined;
    const timer = setTimeout(() => {
      job = requestIdleCallback(() => {
        warmed.current.add(next);
        const route = state.routes.find((r) => r.name === next);
        if (!route || navigation.getState().index !== state.index) return;
        if (
          route.key !== state.routes[state.index].key &&
          !state.history.some((h) => h.type === 'route' && h.key === route.key)
        ) {
          navigation.preload(next);
        }
      });
    }, 550);
    return () => {
      clearTimeout(timer);
      if (job !== undefined) cancelIdleCallback(job);
    };
  }, [navigation, state, foreground]);
  const [typing, setTyping] = React.useState(Keyboard.isVisible());
  React.useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const slot = state.routes.slice(0, state.index).filter((r) => r.name !== 'Compose').length;
  const [width, measure] = React.useState(0),
    still = useStill();
  const x = React.useRef(new Animated.Value(slot)).current;
  const goal = React.useRef(slot);
  const slide = React.useCallback(
    (target: number) => {
      if (goal.current === target) return;
      goal.current = target;
      x.stopAnimation();
      if (still) x.setValue(target);
      else
        Animated.timing(x, {
          toValue: target,
          duration: 110,
          easing: Easing.bezier(0.22, 0.64, 0.25, 1),
          useNativeDriver: true,
          isInteraction: false,
        }).start();
    },
    [still, x]
  );
  React.useLayoutEffect(() => {
    slide(slot);
  }, [slide, slot]);
  const w = Math.max(0, width - 20) / 5;
  if (typing || state.routes[state.index]?.name === 'Compose') return null;
  return (
    <View
      style={{
        backgroundColor: p.bg,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 7),
        paddingHorizontal: 18,
      }}
    >
      <View
        onLayout={(e) => measure(e.nativeEvent.layout.width)}
        style={{
          flexDirection: 'row',
          paddingVertical: 4,
          paddingHorizontal: 10,
          borderRadius: 34,
          alignSelf: 'center',
          width: '100%',
          maxWidth: 405,
          borderWidth: 0.5,
          borderColor: p.border,
          backgroundColor: p.panel,
        }}
      >
        {w > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 6,
              left: 10 + w / 2 - 23,
              height: 44,
              width: 46,
              borderRadius: 24,
              backgroundColor: p.panel3,
              transform: [{translateX: Animated.multiply(x, w)}],
            }}
          />
        )}
        {state.routes.map((route, i) => {
          if (route.name === 'Compose') return null;
          const active = i === state.index,
            [Icon, key] = items[route.name as keyof typeof items];
          const label = route.name === 'Nano' ? 'Pluma' : t('navigation.' + key),
            color = active ? p.accent : p.muted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{selected: active}}
              accessibilityLabel={label}
              android_ripple={{color: p.wash, borderless: false, radius: 21}}
              onPress={() => {
                const e = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!active && !e.defaultPrevented) navigation.navigate(route.name);
              }}
              onLongPress={() => navigation.emit({type: 'tabLongPress', target: route.key})}
              style={({pressed}) => [
                ui.center,
                {
                  flex: 1,
                  height: 48,
                  opacity: pressed ? 0.7 : 1,
                  transform: [{scale: pressed ? 0.94 : 1}],
                },
              ]}
            >
              {route.name === 'Nano' ? (
                <View
                  style={[
                    ui.center,
                    {
                      position: 'absolute',
                      bottom: -1,
                      width: 50,
                      height: 50,
                      borderRadius: 25,
                      backgroundColor: p.panel,
                    },
                  ]}
                >
                  <Pearl orb size={active ? 49 : 45} />
                </View>
              ) : (
                <Icon
                  size={24}
                  color={active ? p.text : p.muted}
                  strokeWidth={active ? 2.2 : 1.75}
                  fill={active ? p.wash : 'transparent'}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
