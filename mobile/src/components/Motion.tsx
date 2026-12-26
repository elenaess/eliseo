import React from 'react';
import {Animated,Easing,StyleSheet,View,AccessibilityInfo} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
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
 {orb?<><LinearGradient colors={['#A1FFF4','#5FAAFB','#7742F1','#DA79FF']} start={{x:.1,y:0}} end={{x:.87,y:1}} style={StyleSheet.absoluteFill}/>
 <LinearGradient colors={['#FFFFFFBC','#FAF7FF00']} style={{position:'absolute',top:size*.07,width:size*.68,height:size*.58,borderRadius:size}}/>
 <View style={{width:size*.61,height:size*.35,borderRadius:size,borderWidth:size*.038,borderColor:'#FFFFFFC9',transform:[{rotate:'-42deg'}]}}/>
 <View style={{position:'absolute',width:size*.61,height:size*.35,borderRadius:size,borderWidth:size*.038,borderColor:'#FFFFFFAB',transform:[{rotate:'42deg'}]}}/></>:
 [0,1,2].map(i=><View key={i} style={{position:'absolute',left:size*(.39+.29*Math.sin(i*2.094)),top:size*(.39-.29*Math.cos(i*2.094)),backgroundColor:p.accent,opacity:1-i*.22,width:size*.22,height:size*.22,borderRadius:size}}/>)}
 </Animated.View>
}
export function Reveal({children}:{children:React.ReactNode}){
 const focus=useIsFocused(),still=useStill(),v=React.useRef(new Animated.Value(1)).current;
 React.useEffect(()=>{if(!focus||still){v.setValue(1);return}v.setValue(0);const a=Animated.timing(v,{toValue:1,duration:280,easing:Easing.out(Easing.cubic),useNativeDriver:true});a.start();return ()=>a.stop()},[focus,still,v]);
 return <Animated.View style={{flex:1,opacity:v,transform:[{translateY:v.interpolate({inputRange:[0,1],outputRange:[13,0]})}]}}>{children}</Animated.View>
}
