import React from 'react';
import {Keyboard, Pressable, View} from 'react-native';
import {Text} from './Typography';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {House,UsersRound,Plus,MessageCircle,UserRound} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import {t,useI18nVersion} from '../i18n';
import {ui,usePlums,purple} from './Plums';

const items={Feed:[House,'home'],Communities:[UsersRound,'communities'],Compose:[Plus,'create'],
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
  if(typing)return null;
  return <View style={{flexDirection:'row',paddingTop:5,paddingHorizontal:4,paddingBottom:Math.max(insets.bottom,6),
    borderTopWidth:1,borderColor:p.border,backgroundColor:p.panel}}>
    {state.routes.map((route,i)=>{
      const active=i===state.index, [Icon,key]=items[route.name as keyof typeof items];
      const label=t('navigation.'+key), color=active?p.accent:p.muted;
      return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{selected:active}} accessibilityLabel={label}
        onPress={()=>{
          const e=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
          if(!active&&!e.defaultPrevented)navigation.navigate(route.name);
        }} onLongPress={()=>navigation.emit({type:'tabLongPress',target:route.key})}
        style={({pressed})=>[ui.center,{flex:route.name==='Communities'?1.25:1,minHeight:56,gap:4,opacity:pressed?0.7:1,transform:[{scale:pressed?0.94:1}]}]}>
        {route.name==='Compose'?<LinearGradient start={{x:0,y:0}} end={{x:1,y:1}} colors={active?['#53259B','#7139D1']:purple}
          style={[ui.center,{height:45,width:51,borderRadius:18}]}><Plus size={26} strokeWidth={2.5} color="white"/></LinearGradient>
          :<><Icon size={22} color={color} strokeWidth={active?2.5:1.9} fill={active?p.wash:'transparent'}/>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{color,fontWeight:active?'700':'400',fontSize:11}}>{label}</Text></>}
      </Pressable>;
    })}
  </View>;
}
