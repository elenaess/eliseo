import React, {forwardRef} from 'react';
import {Text as SystemText, TextInput as SystemInput, StyleSheet, type TextProps, type TextInputProps, type TextStyle} from 'react-native';

function face(style?: Pick<TextStyle,'fontWeight'> | null): TextStyle {
  const weight = style?.fontWeight;
  return {
    fontFamily: weight === 'bold' || Number(weight) >= 600 ? 'ArimoBold' : 'ArimoRegular',
    fontWeight: 'normal',
  };
}
export const Text = forwardRef<React.ComponentRef<typeof SystemText>,TextProps>(({style,...props},ref) =>
  <SystemText {...props} ref={ref} style={[style,face(StyleSheet.flatten(style))]}/>);
export type TextInput = React.ComponentRef<typeof SystemInput>;
export const TextInput = forwardRef<TextInput,TextInputProps>(({style,...props},ref) =>
  <SystemInput selectionColor="#785DB0" {...props} ref={ref} style={[style,face(StyleSheet.flatten(style))]}/>);

export function ProfileText({style,...props}:TextProps){
 const weight=StyleSheet.flatten(style)?.fontWeight;
 return <SystemText {...props} style={[style,{fontFamily:weight==='bold'||Number(weight)>=600?'OpenSansBold':'OpenSansRegular',fontWeight:'normal'}]}/>;
}
