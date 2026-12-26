import React from 'react';
import {Keyboard, Pressable, View} from 'react-native';
import {Orbit} from './Motion';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {House,UsersRound,Plus,MessageCircle,UserRound} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import {t,useI18nVersion} from '../i18n';
import {ui,usePlums,purple} from './Plums';

const items={Feed:[House,'home'],Communities:[UsersRound,'communities'],Nano:[Plus,'create'],
  Messages:[MessageCircle,'messages'],Profile:[UserRound,'profile']} as const;

export function AnimatedTabBar({state,navigation}:BottomTabBarProps){
  useI18nVersion();
  const p=usePlums(),insets=useSafeAreaInsets();
  const [typing,setTyping]=React.useState(Keyboard.isVisible());
  React.useEffect(()=>{
    const show=Keyboard.addListener('keyboardDidShow',()=>setTyping(true));
    const hide=Keyboard.addListener('keyboardDidHide',()=>setTyping(false));
    return ()=>{show.remove();hide.remove();};
  },[]);
  if(typing||state.routes[state.index]?.name==='Compose')return null;
  return <View style={{flexDirection:'row',paddingTop:1,paddingHorizontal:10,paddingBottom:Math.max(insets.bottom,4),
    borderTopWidth:0.5,borderColor:p.border,backgroundColor:p.panel}}>
    {state.routes.map((route,i)=>{
      if(route.name==='Compose')return null;
      const active=i===state.index, [Icon,key]=items[route.name as keyof typeof items];
      const label=route.name==='Nano'?'Plums AI':t('navigation.'+key), color=active?p.accent:p.muted;
      return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{selected:active}} accessibilityLabel={label}
        onPress={()=>{
          const e=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
          if(!active&&!e.defaultPrevented)navigation.navigate(route.name);
        }} onLongPress={()=>navigation.emit({type:'tabLongPress',target:route.key})}
        style={({pressed})=>[ui.center,{flex:1,height:48,opacity:pressed?0.7:1,transform:[{scale:pressed?0.94:1}]}]}>
        {route.name==='Nano'?<View style={[ui.center,{position:'absolute',bottom:1,width:59,height:59,borderRadius:30,backgroundColor:p.panel,elevation:4}]}><Orbit orb size={active?54:51}/></View>
        :<Icon size={24} color={active?p.text:p.muted} strokeWidth={active?2.6:1.85} fill={active?p.wash:'transparent'}/>}
      </Pressable>;
    })}
  </View>;
}
