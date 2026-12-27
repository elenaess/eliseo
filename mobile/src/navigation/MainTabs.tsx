import {Reveal} from '../components/Motion';
import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {AnimatedTabBar} from '../components/AnimatedTabBar';
import type {MainTabParamList} from '../types/navigation';
import {usePlums} from '../components/Plums';

const Tab = createBottomTabNavigator<MainTabParamList>();
export function MainTabs() {
  const p=usePlums();
  return <Tab.Navigator initialRouteName="Feed" backBehavior="history" tabBar={props=><AnimatedTabBar {...props}/>}
    screenLayout={({children})=><Reveal>{children}</Reveal>} screenOptions={{headerShown:false,lazy:true,animation:"none",sceneStyle:{backgroundColor:p.bg}}}>
    <Tab.Screen name="Feed" getComponent={()=>require('../screens/FeedScreen').FeedScreen}/>
    <Tab.Screen name="Communities" getComponent={()=>require('../screens/CommunitiesScreen').CommunitiesScreen}/>
    <Tab.Screen name="Nano" getComponent={()=>require('../screens/NanoScreen').NanoScreen}/>
    <Tab.Screen name="Compose" getComponent={()=>require('../screens/ComposeScreen').ComposeScreen}/>
    <Tab.Screen name="Messages" getComponent={()=>require('../screens/MessagesScreen').MessagesScreen}/>
    <Tab.Screen name="Profile" getComponent={()=>require('../screens/ProfileScreen').ProfileScreen}/>
  </Tab.Navigator>;
}
