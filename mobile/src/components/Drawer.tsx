import React from 'react';
import {Animated,BackHandler,Keyboard,PanResponder,Pressable,ScrollView,StyleSheet,useWindowDimensions,View} from 'react-native';
import {House,UsersRound,MessageCircle,UserRound,Settings,Bell,SquarePen,X,Sparkles} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MenuContext,IconButton,ui,usePlums} from './Plums';
import {Wordmark} from './LogoMark';
import {Text} from './Typography';
import {useStill} from './Motion';
import {t,useI18nVersion} from '../i18n';
import type {MainTabParamList} from '../types/navigation';

type Route=keyof MainTabParamList|'Settings'|'Notifications';
export function Drawer({active,go,children}:{active:string;go:(route:Route)=>void;children:React.ReactNode}){
 useI18nVersion();
 const p=usePlums(),safe=useSafeAreaInsets(),still=useStill();
 const width=Math.min(useWindowDimensions().width*.84,380);
 const x=React.useRef(new Animated.Value(0)).current;
 const [open,setOpen]=React.useState(false);
 const show=React.useCallback((next:boolean)=>{
   Keyboard.dismiss();
   if(next)setOpen(true);
   if(still){x.setValue(next?1:0);setOpen(next);return}
   Animated.spring(x,{toValue:next?1:0,stiffness:560,damping:32,mass:.54,overshootClamping:true,useNativeDriver:true})
    .start(({finished})=>{if(finished)setOpen(next)});
 },[x,still]);
 const reveal=React.useCallback(()=>show(true),[show]);
 React.useEffect(()=>{
   if(!open)return;
   const sub=BackHandler.addEventListener('hardwareBackPress',()=>{show(false);return true});
   return ()=>sub.remove();
 },[open,show]);
 const drag=React.useMemo(()=>PanResponder.create({
   onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>12&&Math.abs(g.dx)>Math.abs(g.dy)*2&&(open?g.dx<0:g.x0<28&&g.dx>0&&active!=='Compose'),
   onPanResponderGrant:()=>x.stopAnimation(),
   onPanResponderMove:(_,g)=>x.setValue(Math.min(1,Math.max(0,(open?1:0)+g.dx/width))),
   onPanResponderRelease:(_,g)=>show(Math.abs(g.vx)>.45?g.vx>0:open?g.dx>-width*.33:g.dx>width*.33),
   onPanResponderTerminate:()=>show(open),
 }),[open,width,show,active,x]);
 const rows=[
  ['Feed',House,t('navigation.home')],['Communities',UsersRound,t('navigation.communities')],
  ['Nano',Sparkles,'Pluma'],['Messages',MessageCircle,t('navigation.messages')],
  ['Notifications',Bell,t('plums.notifications')],['Profile',UserRound,t('navigation.profile')]
 ] as const;
 function visit(route:Route){show(false);if(route!==active)go(route)}
 return <View {...drag.panHandlers} style={[ui.fill,{backgroundColor:p.panel,overflow:'hidden'}]}>
  <Animated.View accessibilityElementsHidden={!open} importantForAccessibility={open?'auto':'no-hide-descendants'}
   pointerEvents={open?'auto':'none'} style={{position:'absolute',width,top:0,left:0,bottom:0,paddingHorizontal:14,paddingTop:safe.top+10,paddingBottom:safe.bottom+14,transform:[{translateX:x.interpolate({inputRange:[0,1],outputRange:[-26,0]})},{scale:x.interpolate({inputRange:[0,1],outputRange:[.95,1]})}]}}>
   <View style={[ui.row,{marginBottom:22}]}><View style={[ui.fill,{paddingLeft:9,minHeight:49,justifyContent:'center'}]}>
     <Wordmark width={Math.min(width-95,132)} tintColor={p.light?'#000000':'#FFFFFF'}/>
    </View>
    <IconButton plain icon={X} label={t('common.close')} onPress={()=>show(false)}/></View>
   <ScrollView style={ui.fill}>{rows.map(([key,Icon,label])=>
    <Pressable key={key} accessibilityRole="button" accessibilityState={{selected:active===key}} onPress={()=>visit(key)}
     style={({pressed})=>[ui.row,{gap:16,minHeight:52,paddingHorizontal:15,borderRadius:18,backgroundColor:pressed||active===key?p.panel3:'transparent'}]}>
      <Icon size={22} color={key==='Nano'?p.accent:p.text} strokeWidth={1.7}/><Text style={{fontSize:16,color:p.text}}>{label}</Text>
    </Pressable>)}</ScrollView>
   <View style={[ui.row,{borderTopWidth:StyleSheet.hairlineWidth,borderColor:p.border,paddingTop:14}]}>
    <Pressable accessibilityRole="button" onPress={()=>visit('Settings')} style={[ui.row,ui.fill,{paddingLeft:14,minHeight:48}]}>
     <Settings size={21} color={p.text}/><Text style={{fontSize:16,color:p.text}}>{t('settings.title')}</Text>
    </Pressable>
    <IconButton active icon={SquarePen} label={t('feed.createTitle')} onPress={()=>visit('Compose')}/>
   </View>
  </Animated.View>
  <Animated.View style={{flex:1,backgroundColor:p.bg,overflow:'hidden',
    borderRadius:x.interpolate({inputRange:[0,1],outputRange:[0,22]}),
    transform:[{translateX:Animated.multiply(x,width*.98)},{scale:x.interpolate({inputRange:[0,1],outputRange:[1,.96]})}]}}>
   <View style={ui.fill} importantForAccessibility={open?'no-hide-descendants':'auto'} accessibilityElementsHidden={open}>
    <MenuContext.Provider value={reveal}>{children}</MenuContext.Provider>
   </View>
   <Animated.View pointerEvents={open?'auto':'none'} style={[StyleSheet.absoluteFill,{backgroundColor:'#000',opacity:Animated.multiply(x,.52)}]}>
    <Pressable accessibilityLabel={t('common.close')} style={ui.fill} onPress={()=>show(false)}/>
   </Animated.View>
  </Animated.View>
 </View>
}
