import React from 'react';
import {Animated,Easing,StyleSheet,View,AccessibilityInfo} from 'react-native';
import Svg,{Defs,RadialGradient,Stop,Circle,Path} from 'react-native-svg';
import {ui,usePlums} from './Plums';
import {useIsFocused} from '@react-navigation/native';
export function useStill(){
 const [still,set]=React.useState(false);
 React.useEffect(()=>{AccessibilityInfo.isReduceMotionEnabled().then(set).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',set);return ()=>sub.remove()},[]);
 return still;
}
export function Orbit({orb=false,size=28}:{orb?:boolean;size?:number}){
 const p=usePlums(),v=React.useRef(new Animated.Value(0)).current,still=useStill();
 React.useEffect(()=>{
  if(still)return;
  const loop=Animated.loop(Animated.timing(v,{toValue:1,duration:orb?12500:1050,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
  loop.start();return ()=>loop.stop();
 },[v,still,orb]);
 return <Animated.View accessible={!orb} accessibilityLabel={orb?undefined:'Carregando'} style={[ui.center,{width:size,height:size,borderRadius:size/2,overflow:'hidden',transform:[{rotate:v.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]}]}>
 {orb?<Svg width={size} height={size} viewBox="0 0 100 100">
  <Defs>
   <RadialGradient id="pearl" cx="33%" cy="23%" r="78%">
    <Stop offset="0" stopColor="#FFFFEB"/><Stop offset=".22" stopColor="#B5F4E8"/><Stop offset=".54" stopColor="#44B4A8"/><Stop offset=".84" stopColor="#104658"/><Stop offset="1" stopColor="#72CABD"/>
   </RadialGradient>
  </Defs>
  <Circle cx="50" cy="50" r="49" fill="url(#pearl)" stroke="#BDE4DC" strokeWidth="1.4"/>
  <Path d="M5 63 Q37 79 62 41 Q80 16 96 38 C80 31 72 64 48 72 Q22 81 5 63" fill="#FFF1C5" opacity=".9"/>
  <Path d="M13 71 Q41 98 76 61 Q50 104 13 71" fill="#A1FDF3"/>
  <Path d="M13 30 Q28 5 58 10 Q29 11 13 30" fill="#FFF"/>
 </Svg>:
 [0,1,2].map(i=><View key={i} style={{position:'absolute',left:size*(.39+.29*Math.sin(i*2.094)),top:size*(.39-.29*Math.cos(i*2.094)),backgroundColor:p.accent,opacity:1-i*.22,width:size*.22,height:size*.22,borderRadius:size}}/>)}
 </Animated.View>
}
export function Reveal({children}:{children:React.ReactNode}){
 const focus=useIsFocused(),still=useStill(),v=React.useRef(new Animated.Value(1)).current;
 React.useEffect(()=>{if(!focus||still){v.setValue(1);return}v.setValue(0);const a=Animated.timing(v,{toValue:1,duration:165,easing:Easing.out(Easing.cubic),useNativeDriver:true});a.start();return ()=>a.stop()},[focus,still,v]);
 return <Animated.View style={{flex:1,opacity:v,transform:[{translateY:v.interpolate({inputRange:[0,1],outputRange:[6,0]})}]}}>{children}</Animated.View>
}
