import {Drawer} from '../components/Drawer';
import {View, Easing, useWindowDimensions} from 'react-native';
import {Butterfly, useStill} from '../components/Motion';
import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {AnimatedTabBar} from '../components/AnimatedTabBar';
import type {MainTabParamList} from '../types/navigation';
import {usePlums} from '../components/Plums';

const Tab = createBottomTabNavigator<MainTabParamList>();
function Pulse({index}: {index: number}) {
  const last = React.useRef(index),
    [show, set] = React.useState(false),
    still = useStill();
  React.useLayoutEffect(() => {
    if (last.current === index) return;
    last.current = index;
    if (still) {
      set(false);
      return;
    }
    set(true);
    const timer = setTimeout(() => set(false), 155);
    return () => clearTimeout(timer);
  }, [index, still]);
  return show && !still ? (
    <View
      accessible={false}
      pointerEvents="none"
      style={{position: 'absolute', top: '50%', left: '50%', marginLeft: -23, marginTop: -23}}
    >
      <Butterfly size={46} />
    </View>
  ) : null;
}
export function MainTabs() {
  const p = usePlums(),
    still = useStill(),
    {width} = useWindowDimensions();
  React.useEffect(() => {
    const modules = [
      () => require('../screens/CommunitiesScreen'),
      () => require('../screens/NanoScreen'),
      () => require('../screens/MessagesScreen'),
      () => require('../screens/ProfileScreen'),
      () => require('../screens/ComposeScreen'),
    ];
    const idle = globalThis as typeof globalThis & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (n: number) => void;
    };
    if (!idle.requestIdleCallback || !idle.cancelIdleCallback) return;
    const {requestIdleCallback, cancelIdleCallback} = idle;
    let handle: number;
    const warm = () => {
      modules.shift()?.();
      if (modules.length) handle = requestIdleCallback(warm);
    };
    handle = requestIdleCallback(warm);
    return () => cancelIdleCallback(handle);
  }, []);
  return (
    <Tab.Navigator
      layout={({children, state, navigation}) => (
        <Drawer
          active={state.routes[state.index].name}
          go={(name) => {
            if (name === 'Settings' || name === 'Notifications') navigation.getParent()?.navigate(name);
            else navigation.navigate(name);
          }}
        >
          {children}
          <Pulse index={state.index} />
        </Drawer>
      )}
      initialRouteName="Feed"
      backBehavior="history"
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={({route}) => ({
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        sceneStyle: {backgroundColor: p.bg, overflow: 'hidden'},
        transitionSpec: {
          animation: 'timing',
          config: {duration: still ? 0 : 88, easing: Easing.bezier(0.2, 0.78, 0.21, 1)},
        },
        sceneStyleInterpolator: ({current}) => {
          const curve = (left: number, mid: number, right: number) =>
            current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [left, mid, right],
              extrapolate: 'clamp',
            });
          return {
            sceneStyle: {
              opacity: curve(0.42, 1, 1),
              transform: [
                {translateX: route.name === 'Compose' ? 0 : curve(-width * 0.06, 0, width * 0.22)},
                {translateY: route.name === 'Compose' ? curve(85, 0, 85) : 0},
                {scale: curve(0.98, 1, 0.994)},
              ],
            },
          };
        },
      })}
    >
      <Tab.Screen name="Feed" getComponent={() => require('../screens/FeedScreen').FeedScreen} />
      <Tab.Screen
        name="Communities"
        getComponent={() => require('../screens/CommunitiesScreen').CommunitiesScreen}
      />
      <Tab.Screen name="Nano" getComponent={() => require('../screens/NanoScreen').NanoScreen} />
      <Tab.Screen
        name="Compose"
        getComponent={() => require('../screens/ComposeScreen').ComposeScreen}
      />
      <Tab.Screen
        name="Messages"
        getComponent={() => require('../screens/MessagesScreen').MessagesScreen}
      />
      <Tab.Screen
        name="Profile"
        getComponent={() => require('../screens/ProfileScreen').ProfileScreen}
      />
    </Tab.Navigator>
  );
}
