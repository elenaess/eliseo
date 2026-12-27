import {Drawer} from '../components/Drawer';
import {Easing,useWindowDimensions} from 'react-native';
import {useStill} from '../components/Motion';
import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {AnimatedTabBar} from '../components/AnimatedTabBar';
import type {MainTabParamList} from '../types/navigation';
import {usePlums} from '../components/Plums';

const Tab = createBottomTabNavigator<MainTabParamList>();
export function MainTabs() {
  const p=usePlums(), still=useStill(), {width}=useWindowDimensions();
  return <Tab.Navigator layout={({children,state,navigation})=><Drawer active={state.routes[state.index].name} go={name=>{if(name==="Settings"||name==="Notifications")navigation.getParent()?.navigate(name);else navigation.navigate(name)}}>{children}</Drawer>} initialRouteName="Feed" backBehavior="history" tabBar={props=><AnimatedTabBar {...props}/>}
    screenOptions={({route})=>({
      headerShown:false,lazy:true,sceneStyle:{backgroundColor:p.bg,overflow:'hidden'},
      transitionSpec:{animation:'timing',config:{duration:still?0:305,easing:Easing.bezier(.2,.78,.21,1)}},
      sceneStyleInterpolator:({current})=>{
        const curve=(left:number,mid:number,right:number)=>current.progress.interpolate({
          inputRange:[-1,0,1],outputRange:[left,mid,right],extrapolate:'clamp'});
        return {sceneStyle:{
          opacity:curve(.42,1,1),borderRadius:curve(20,0,24),
          transform:[{translateX:route.name==='Compose'?0:curve(-width*.27,0,width)},
            {translateY:route.name==='Compose'?curve(420,0,420):0},{scale:curve(.945,1,.985)}]
        }};
      }
    })}>
    <Tab.Screen name="Feed" getComponent={()=>require('../screens/FeedScreen').FeedScreen}/>
    <Tab.Screen name="Communities" getComponent={()=>require('../screens/CommunitiesScreen').CommunitiesScreen}/>
    <Tab.Screen name="Nano" getComponent={()=>require('../screens/NanoScreen').NanoScreen}/>
    <Tab.Screen name="Compose" getComponent={()=>require('../screens/ComposeScreen').ComposeScreen}/>
    <Tab.Screen name="Messages" getComponent={()=>require('../screens/MessagesScreen').MessagesScreen}/>
    <Tab.Screen name="Profile" getComponent={()=>require('../screens/ProfileScreen').ProfileScreen}/>
  </Tab.Navigator>;
}
