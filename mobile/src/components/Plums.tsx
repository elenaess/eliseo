import {useStill} from './useStill';
import React from 'react';
import {Animated,ActivityIndicator, Easing, Pressable, StyleSheet, View} from 'react-native';
import {Text, TextInput} from './Typography';
import LinearGradient from 'react-native-linear-gradient';
import {Menu,Search, X, type LucideIcon} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAppAppearance} from '../context/AppAppearanceContext';
import {t} from '../i18n';

export const MenuContext=React.createContext<null|(()=>void)>(null);
export function MenuButton(){
 const open=React.useContext(MenuContext);
 return open?<IconButton label="Abrir menu" icon={Menu} onPress={open}/>:null;
}
export function Touch(props:React.ComponentProps<typeof Pressable>){
 const v=React.useRef(new Animated.Value(1)).current;
 const scale=(toValue:number)=>Animated.spring(v,{toValue,damping:27,stiffness:950,mass:.34,useNativeDriver:true,isInteraction:false}).start();
 return <Animated.View style={{transform:[{scale:v}]}}><Pressable {...props} onPressIn={()=>scale(.94)} onPressOut={()=>scale(1)}/></Animated.View>
}
export function usePlums() {
  const {palette, isWhite} = useAppAppearance();
  return React.useMemo(()=>({...palette, light:isWhite, accent:isWhite?'#5A3AAD':'#CBB7FF',
    wash:isWhite?'#EDE9F5':'#34312F', danger:isWhite?'#BB224D':'#FF8FA9',
    field:isWhite?'#DEDAD6':'#46423F'}),[palette,isWhite]);
}
export const ui = StyleSheet.create({
  fill:{flex:1}, row:{flexDirection:'row', alignItems:'center',gap:10},
  center:{alignItems:'center',justifyContent:'center'},
  title:{fontSize:24, fontWeight:'700',letterSpacing:-0.8},
  heading:{fontSize:17,fontWeight:'700',letterSpacing:-0.3},
  body:{fontSize:15,lineHeight:22}, hint:{fontSize:13,lineHeight:19},
  pad:{paddingHorizontal:18}, section:{paddingHorizontal:18,paddingVertical:16,gap:12},
  icon:{width:42,height:42,borderRadius:22,alignItems:'center',justifyContent:'center'},
  field:{borderRadius:26,minHeight:49,borderWidth:1,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:11},
  input:{flex:1,fontSize:15,paddingVertical:11},
  button:{minHeight:44,borderRadius:24,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:18,paddingVertical:10},
  card:{borderRadius:18,borderWidth:StyleSheet.hairlineWidth,overflow:'hidden'},
});
export const purple = ['#7050B8','#61449B'];
export function Aurora({height=244}:{height?:number}) {
  const p=usePlums();
  return <View pointerEvents="none" style={{position:'absolute',left:0,top:0,right:0,height,opacity:.38}}>
    <LinearGradient style={StyleSheet.absoluteFill} start={{x:0,y:0.15}} end={{x:1,y:0}}
      colors={p.light?['#E4DEEE','#EEEBF0','#F7F4F1','#F8F6F2']:['#393340','#282528','#272524','#242321']}/>
    <LinearGradient style={StyleSheet.absoluteFill} colors={[p.bg+'00',p.bg+'94',p.bg]} locations={[0,0.54,1]}/>
  </View>;
}
export function Header({title,children,actions,leading}:{title:string;children?:React.ReactNode;actions?:React.ReactNode;leading?:React.ReactNode}) {
  const p=usePlums(),safe=useSafeAreaInsets();
  return <View style={{paddingTop:safe.top+5,paddingBottom:10,paddingHorizontal:14,gap:10,backgroundColor:p.bg}}>

    <View style={[ui.row,{minHeight:48,gap:4}]}><View style={{width:42}}>{leading??<MenuButton/>}</View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.heading,ui.fill,{color:p.text,textAlign:"center",fontSize:16}]}>{title}</Text>
      {actions??<View style={{width:42}}/>}
    </View>
    {children}
  </View>;
}
export function IconButton({label,icon:Icon,onPress,active,plain,disabled}:{label:string;icon:LucideIcon;onPress:()=>void;active?:boolean;plain?:boolean;disabled?:boolean}) {
  const p=usePlums();
  return <Touch accessibilityLabel={label} accessibilityRole="button" hitSlop={2} onPress={onPress} disabled={disabled}
    style={({pressed})=>[ui.icon,{opacity:disabled?0.45:pressed?0.65:1,backgroundColor:active?p.text:plain?'transparent':p.panel}]}>
    <Icon size={21} color={active?p.bg:p.text} strokeWidth={1.8}/>
  </Touch>;
}
export function Action({label,icon:Icon,onPress,busy,disabled,secondary,compact}:{label:string;icon?:LucideIcon;onPress:()=>void;busy?:boolean;disabled?:boolean;secondary?:boolean;compact?:boolean}) {
  const p=usePlums(), color=secondary?p.text:p.bg;
  return <Touch disabled={disabled||busy} accessibilityRole="button" accessibilityLabel={label}
    style={({pressed})=>({opacity:disabled?0.52:pressed?0.75:1})} onPress={onPress}>
    <LinearGradient colors={secondary?[p.panel2,p.panel2]:[p.text,p.text]} start={{x:0,y:0}} end={{x:1,y:1}}
      style={[ui.button, compact?{minHeight:39,paddingHorizontal:15,paddingVertical:8}:{minHeight:49}]}>
      {busy?<ActivityIndicator color={color} size="small"/>:Icon?<Icon size={17} color={color}/>:null}
      <Text numberOfLines={1} style={{color,fontWeight:'700',fontSize:compact?14:16,flexShrink:1}}>{label}</Text>
    </LinearGradient>
  </Touch>;
}
export function SearchBox({value,onChange,placeholder,autoFocus}:{value:string;onChange:(v:string)=>void;placeholder:string;autoFocus?:boolean}){
  const p=usePlums();
  return <View style={[ui.field,{backgroundColor:p.panel,borderColor:p.field}]}>
    <Search size={21} color={p.muted}/>
    <TextInput autoFocus={autoFocus} autoCorrect={false} autoCapitalize="none" placeholder={placeholder}
      accessibilityLabel={placeholder} placeholderTextColor={p.muted} style={[ui.input,{color:p.text}]} value={value} returnKeyType="search" onChangeText={onChange}/>
    {!!value&&<Pressable accessibilityLabel={t('common.close')} onPress={()=>onChange('')} hitSlop={12}><X color={p.muted} size={18}/></Pressable>}
  </View>;
}
export function Sections({items,index,onChange}:{items:string[];index:number;onChange:(i:number)=>void}){
  const p=usePlums();
  const still=useStill();
  const [width,measure]=React.useState(0),x=React.useRef(new Animated.Value(index)).current;
  const moving=React.useRef(false);
  React.useLayoutEffect(()=>{
    if(moving.current)return;
    const a=Animated.timing(x,{toValue:index,duration:still?0:110,easing:Easing.bezier(0.22,0.64,0.25,1),isInteraction:false,useNativeDriver:true});
    a.start();return ()=>a.stop();
  },[index,x,still]);
  const choose=(next:number)=>{
    if(next===index||moving.current)return;
    moving.current=true;
    x.stopAnimation();
    Animated.timing(x,{toValue:next,duration:still?0:110,easing:Easing.bezier(0.22,0.64,0.25,1),isInteraction:false,useNativeDriver:true})
      .start(({finished})=>{moving.current=false;if(finished)onChange(next)});
  };
  const slot=Math.max(width-8,0)/items.length;
  return <View onLayout={e=>measure(e.nativeEvent.layout.width)} style={{flexDirection:'row',marginHorizontal:16,marginVertical:7,padding:4,borderRadius:26,backgroundColor:p.panel}}>
    {items.map((label,i)=><Pressable accessibilityRole="tab" accessibilityState={{selected:index===i}}
      onPress={()=>choose(i)} key={label} style={[ui.fill,ui.center,{minHeight:38,zIndex:1,paddingHorizontal:4}]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:14,fontWeight:'700',color:index===i?p.text:p.muted}}>{label}</Text>
    </Pressable>)}
    {width>0&&<Animated.View pointerEvents="none" style={{position:'absolute',left:4,top:4,bottom:4,width:slot,borderRadius:22,backgroundColor:p.panel3,transform:[{translateX:Animated.multiply(x,slot)}]}}/>}
  </View>;
}
export function Empty({icon:Icon,title,hint,children}:{icon:LucideIcon;title:string;hint?:string;children?:React.ReactNode}) {
  const p=usePlums();
  return <View style={[ui.center,{gap:10,paddingHorizontal:32,paddingVertical:46}]}>
    <View style={[ui.center,{height:60,width:60,borderRadius:22,backgroundColor:p.wash}]}><Icon color={p.accent} size={27}/></View>
    <Text style={[ui.heading,{color:p.text,textAlign:'center'}]}>{title}</Text>
    {!!hint&&<Text style={[ui.body,{textAlign:'center',color:p.muted,maxWidth:300}]}>{hint}</Text>}
    {children}
  </View>;
}
