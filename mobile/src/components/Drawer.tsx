import React from 'react';
import {Animated,BackHandler,Keyboard,PanResponder,Pressable,ScrollView,StyleSheet,useWindowDimensions,View} from 'react-native';
import {House,UsersRound,MessageCircle,Settings,Bell,SquarePen,LogOut} from 'lucide-react-native';
import {signOut} from '@react-native-firebase/auth';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MenuContext,IconButton,ui,usePlums} from './Plums';
import {Orbit} from './Motion';
import {LogoMark} from './LogoMark';
import {Avatar} from './Avatar';
import {Text} from './Typography';
import {useStill} from './Motion';
import {t,useI18nVersion} from '../i18n';
import {auth,listenToUserProfile,type EliseoUser} from '../services/firebase';
import {unregisterPushForUser} from '../services/push';
import type {MainTabParamList} from '../types/navigation';

type Route=keyof MainTabParamList|'Settings'|'Notifications';
export function Drawer({active,go,children}:{active:string;go:(route:Route)=>void;children:React.ReactNode}){
 useI18nVersion();
 const p=usePlums(),safe=useSafeAreaInsets(),still=useStill();
 const width=Math.min(useWindowDimensions().width*.86,390);
 const x=React.useRef(new Animated.Value(0)).current;
 const [open,setOpen]=React.useState(false),[profile,setProfile]=React.useState<EliseoUser|null>(null);
 React.useEffect(()=>{
   const uid=auth.currentUser?.uid;
   if(!uid){setProfile(null);return}
   return listenToUserProfile(uid,setProfile);
 },[]);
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
  ['Feed',House,'Início'],['Communities',UsersRound,'Comunidades'],
  ['Messages',MessageCircle,'Mensagens'],['Notifications',Bell,'Notificações'],
  ['Nano',null,'Pluma']
 ] as const;
 function visit(route:Route){show(false);if(route!==active)go(route)}
 async function logout(){
   const uid=auth.currentUser?.uid;
   show(false);
   if(uid)await unregisterPushForUser(uid).catch(()=>{});
   await signOut(auth);
 }
 const name=profile?.socialName||profile?.username||auth.currentUser?.displayName||'Sua conta';
 const handle=profile?.username?'@'+profile.username:'';
 return <View {...drag.panHandlers} style={[ui.fill,{backgroundColor:p.panel,overflow:'hidden'}]}>
  <Animated.View accessibilityElementsHidden={!open} importantForAccessibility={open?'auto':'no-hide-descendants'}
   pointerEvents={open?'auto':'none'} style={{position:'absolute',width,top:0,left:0,bottom:0,paddingHorizontal:16,paddingTop:safe.top+5,paddingBottom:safe.bottom+14,transform:[{translateX:x.interpolate({inputRange:[0,1],outputRange:[-26,0]})},{scale:x.interpolate({inputRange:[0,1],outputRange:[.95,1]})}]}}>
   <View style={{paddingHorizontal:2,paddingTop:2,paddingBottom:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.border,gap:11}}>
    <View style={[ui.row,{justifyContent:'space-between',alignItems:'center'}]}>
     <Pressable accessibilityRole="button" onPress={()=>visit('Profile')} style={[ui.row,{flex:1,alignItems:'center',gap:12}]}>
      <Avatar size={52} name={name} uri={profile?.avatar}/>
      <View style={{flex:1,gap:3}}>
       <Text numberOfLines={1} style={{fontSize:17,fontWeight:'700',color:p.text}}>{name}</Text>
       {!!handle&&<Text numberOfLines={1} style={{fontSize:13,fontStyle:'italic',fontWeight:'300',color:p.muted}}>{handle}</Text>}
      </View>
     </Pressable>
     <LogoMark size={42} tintColor={p.light?'#171614':'#FFFFFF'}/>
    </View>
    <View style={[ui.row,{paddingLeft:64,gap:20,alignItems:'center'}]}>
     <Text style={{fontSize:12,color:p.muted}}><Text style={{fontSize:13,fontWeight:'700',color:p.text}}>{profile?.followersCount ?? 0}</Text> seguidores</Text>
     <Text style={{fontSize:12,color:p.muted}}><Text style={{fontSize:13,fontWeight:'700',color:p.text}}>{profile?.followingCount ?? 0}</Text> seguindo</Text>
    </View>
   </View>
   <ScrollView style={ui.fill} contentContainerStyle={{flexGrow:1,justifyContent:'center'}} showsVerticalScrollIndicator={false}>
    {rows.map(([key,Icon,label])=>
     <Pressable key={key} accessibilityRole="button" accessibilityState={{selected:active===key}} onPress={()=>visit(key)}
      style={({pressed})=>[ui.row,{gap:17,minHeight:53,paddingHorizontal:14,borderRadius:17,backgroundColor:pressed||active===key?p.panel3:'transparent'}]}>
      <View style={[ui.center,{width:22,height:22}]}>
       {key==='Nano'?<Orbit orb size={22}/>:Icon?<Icon size={22} color={p.text} strokeWidth={1.8}/>:null}
      </View>
      <Text style={{fontSize:16,color:p.text,fontWeight:active===key?'700':'500'}}>{label}</Text>
     </Pressable>)}
     <Pressable accessibilityRole="button" onPress={()=>void logout()} style={({pressed})=>[ui.row,{gap:17,minHeight:53,paddingHorizontal:14,borderRadius:17,backgroundColor:pressed?p.panel3:'transparent'}]}>
       <View style={[ui.center,{width:22,height:22}]}><LogOut size={22} color={p.text} strokeWidth={1.8}/></View><Text style={{fontSize:16,color:p.text}}>Sair</Text>
     </Pressable>
   </ScrollView>
   <View style={[ui.row,{borderTopWidth:StyleSheet.hairlineWidth,borderColor:p.border,paddingTop:12}]}>
    <Pressable accessibilityRole="button" onPress={()=>visit('Settings')} style={[ui.row,ui.fill,{paddingLeft:12,minHeight:48}]}>
     <Settings size={21} color={p.text}/><Text style={{fontSize:16,color:p.text}}>Configurações</Text>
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