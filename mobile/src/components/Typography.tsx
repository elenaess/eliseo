import React, {forwardRef} from 'react';
import {Text as SystemText, TextInput as SystemInput, StyleSheet, type TextProps, type TextInputProps, type TextStyle} from 'react-native';

function face(style?: TextStyle): TextStyle {
  const weight = style?.fontWeight;
  return {
    fontFamily: weight === 'bold' || Number(weight) >= 600 ? 'ArimoBold' : 'ArimoRegular',
    fontWeight: 'normal',
  };
}
export const Text = forwardRef<SystemText,TextProps>(({style,...props},ref) =>
  <SystemText {...props} ref={ref} style={[style,face(StyleSheet.flatten(style))]}/>);
export type TextInput = SystemInput;
export const TextInput = forwardRef<SystemInput,TextInputProps>(({style,...props},ref) =>
  <SystemInput selectionColor="#935BE5" {...props} ref={ref} style={[style,face(StyleSheet.flatten(style))]}/>);
