import React from 'react';
import {Animated,Keyboard, Pressable, View} from 'react-native';
import {Orbit,useStill} from './Motion';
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
  const slot=state.routes.slice(0,state.index).filter(r=>r.name!=='Compose').length;
  const [width,measure]=React.useState(0),[moving,showDots]=React.useState(false),still=useStill();
  const x=React.useRef(new Animated.Value(slot)).current,prev=React.useRef(state.index);
  React.useEffect(()=>{
    const a=Animated.spring(x,{toValue:slot,stiffness:360,damping:25,mass:.7,useNativeDriver:true});a.start();
    const changed=prev.current!==state.index;prev.current=state.index;
    showDots(changed&&!still);
    const timer=setTimeout(()=>showDots(false),520);
    return ()=>{a.stop();clearTimeout(timer)};
  },[slot,state.index,x,still]);
  const w=Math.max(0,width-20)/5;
  if(typing||state.routes[state.index]?.name==='Compose')return null;
  return <View onLayout={e=>measure(e.nativeEvent.layout.width)} style={{flexDirection:'row',paddingTop:1,paddingHorizontal:10,paddingBottom:Math.max(insets.bottom,4),
    borderTopWidth:0.5,borderColor:p.border,backgroundColor:p.panel}}>
    {w>0&&<Animated.View pointerEvents="none" style={{position:'absolute',top:48,left:10+w/2-11,height:3,width:22,borderRadius:3,backgroundColor:p.accent,transform:[{translateX:Animated.multiply(x,w)}]}}/>}
    {moving&&<View pointerEvents="none" style={[ui.center,{position:'absolute',top:-64,left:'50%',marginLeft:-19,width:38,height:38,borderRadius:19,elevation:3,backgroundColor:p.panel}]}><Orbit size={28}/></View>}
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
