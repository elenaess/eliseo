import React,{type ReactNode} from 'react';
import {Pressable,type StyleProp,type ViewStyle} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';
import {auth} from '../services/firebase';

export function canOpenUserProfile(targetUid:string,currentUid:string){
  return !!targetUid&&targetUid!==currentUid;
}
export function UserProfileTrigger({uid,children,style}:{uid:string;children:ReactNode;style?:StyleProp<ViewStyle>}){
  const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const enabled=canOpenUserProfile(uid,auth.currentUser?.uid||'');
  return <Pressable accessibilityRole={enabled?'button':undefined} disabled={!enabled}
    onPress={()=>nav.navigate('PublicProfile',{uid})} style={style}>{children}</Pressable>;
}
