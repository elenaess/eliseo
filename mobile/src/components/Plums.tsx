import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {Text, TextInput} from './Typography';
import LinearGradient from 'react-native-linear-gradient';
import {Search, X, type LucideIcon} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAppAppearance} from '../context/AppAppearanceContext';
import {t} from '../i18n';

export function usePlums() {
  const {palette, isWhite} = useAppAppearance();
  return React.useMemo(()=>({...palette, light:isWhite, accent:isWhite?'#6C32BF':'#CBA6FF',
    wash:isWhite?'#F1E9FF':'#37264C', danger:isWhite?'#BB224D':'#FF8FA9',
    field:isWhite?'#E5D7F7':'#433356'}),[palette,isWhite]);
}
export const ui = StyleSheet.create({
  fill:{flex:1}, row:{flexDirection:'row', alignItems:'center',gap:10},
  center:{alignItems:'center',justifyContent:'center'},
  title:{fontSize:26, fontWeight:'700',letterSpacing:-0.8},
  heading:{fontSize:17,fontWeight:'700',letterSpacing:-0.3},
  body:{fontSize:15,lineHeight:22}, hint:{fontSize:13,lineHeight:19},
  pad:{paddingHorizontal:18}, section:{paddingHorizontal:18,paddingVertical:16,gap:12},
  icon:{width:42,height:42,borderRadius:22,alignItems:'center',justifyContent:'center'},
  field:{borderRadius:17,minHeight:50,borderWidth:1,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:11},
  input:{flex:1,fontSize:15,paddingVertical:11},
  button:{minHeight:44,borderRadius:24,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:18,paddingVertical:10},
  card:{borderRadius:20,borderWidth:1,overflow:'hidden'},
});
export const purple = ['#7331D4','#9242D9'];
export function Aurora({height=244}:{height?:number}) {
  const p=usePlums();
  return <View pointerEvents="none" style={{position:'absolute',left:0,top:0,right:0,height}}>
    <LinearGradient style={StyleSheet.absoluteFill} start={{x:0,y:0.15}} end={{x:1,y:0}}
      colors={p.light?['#96EEEA','#C7DFFA','#D5BCFF','#DAA7FF']:['#12434D','#282749','#4E2773','#622A75']}/>
    <LinearGradient style={StyleSheet.absoluteFill} colors={[p.bg+'00',p.bg+'94',p.bg]} locations={[0,0.54,1]}/>
  </View>;
}
export function Header({title,children,actions,leading}:{title:string;children?:React.ReactNode;actions?:React.ReactNode;leading?:React.ReactNode}) {
  const p=usePlums(),safe=useSafeAreaInsets();
  return <View style={{paddingTop:safe.top+10,paddingBottom:14,paddingHorizontal:16,gap:14}}>
    <Aurora height={safe.top+(children?170:110)}/>
    <View style={[ui.row,{minHeight:46}]}>{leading}
      <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.title,ui.fill,{color:p.text}]}>{title}</Text>
      {actions}
    </View>
    {children}
  </View>;
}
export function IconButton({label,icon:Icon,onPress,active,plain,disabled}:{label:string;icon:LucideIcon;onPress:()=>void;active?:boolean;plain?:boolean;disabled?:boolean}) {
  const p=usePlums();
  return <Pressable accessibilityLabel={label} accessibilityRole="button" hitSlop={2} onPress={onPress} disabled={disabled}
    style={({pressed})=>[ui.icon,{opacity:disabled?0.45:pressed?0.65:1,backgroundColor:active?'#7737CD':plain?'transparent':p.panel+'C9'}]}>
    <Icon size={21} color={active?'white':p.text} strokeWidth={2}/>
  </Pressable>;
}
export function Action({label,icon:Icon,onPress,busy,disabled,secondary,compact}:{label:string;icon?:LucideIcon;onPress:()=>void;busy?:boolean;disabled?:boolean;secondary?:boolean;compact?:boolean}) {
  const p=usePlums(), color=secondary?p.accent:'#FFFFFF';
  return <Pressable disabled={disabled||busy} accessibilityRole="button" accessibilityLabel={label}
    style={({pressed})=>({opacity:disabled?0.52:pressed?0.75:1})} onPress={onPress}>
    <LinearGradient colors={secondary?[p.wash,p.wash]:purple} start={{x:0,y:0}} end={{x:1,y:1}}
      style={[ui.button, compact?{minHeight:39,paddingHorizontal:15,paddingVertical:8}:{minHeight:49}]}>
      {busy?<ActivityIndicator color={color} size="small"/>:Icon?<Icon size={17} color={color}/>:null}
      <Text numberOfLines={1} style={{color,fontWeight:'700',fontSize:compact?14:16,flexShrink:1}}>{label}</Text>
    </LinearGradient>
  </Pressable>;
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
  return <View style={{flexDirection:'row',borderBottomWidth:1,borderColor:p.border,paddingHorizontal:10}}>
    {items.map((label,i)=><Pressable accessibilityRole="tab" accessibilityState={{selected:index===i}}
      onPress={()=>onChange(i)} key={label} style={[ui.fill,ui.center,{minHeight:47,paddingHorizontal:4}]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:14,fontWeight:'700',color:index===i?p.accent:p.muted}}>{label}</Text>
      {index===i&&<View style={{position:'absolute',height:3,borderRadius:3,bottom:0,backgroundColor:p.accent,width:36}}/>}
    </Pressable>)}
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
