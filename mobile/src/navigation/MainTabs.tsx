import {Drawer} from '../components/Drawer';
import {Easing, useWindowDimensions} from 'react-native';
import {useStill} from '../components/Motion';
import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {AnimatedTabBar} from '../components/AnimatedTabBar';
import type {MainTabParamList} from '../types/navigation';
import {usePlums} from '../components/Plums';

const Tab = createBottomTabNavigator<MainTabParamList>();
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
        </Drawer>
      )}
      initialRouteName="Feed"
      backBehavior="history"
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={() => ({
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        sceneStyle: {backgroundColor: p.bg, overflow: 'hidden'},
        transitionSpec: {
          animation: 'timing',
          config: {
            duration: still ? 0 : 195,
            easing: Easing.bezier(0.22, 0.64, 0.25, 1),
            isInteraction: false,
          },
        },
        sceneStyleInterpolator: ({current}) => ({
          sceneStyle: {
            transform: [
              {
                translateX: current.progress.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [-width, 0, width],
                  extrapolate: 'clamp',
                }),
              },
            ],
          },
        }),
      })}
    >
      <Tab.Screen name="Feed" getComponent={() => require('../screens/FeedScreen').FeedScreen} />
      <Tab.Screen
        name="Communities"
        getComponent={() => require('../screens/CommunitiesScreen').CommunitiesScreen}
      />
      <Tab.Screen name="Nano" getComponent={() => require('../screens/NanoScreen').NanoScreen} />
      <Tab.Screen name="Compose" getComponent={() => require('../screens/ComposeScreen').ComposeScreen} />
      <Tab.Screen
        name="Messages"
        getComponent={() => require('../screens/MessagesScreen').MessagesScreen}
      />
      <Tab.Screen name="Profile" getComponent={() => require('../screens/ProfileScreen').ProfileScreen} />
    </Tab.Navigator>
  );
}
