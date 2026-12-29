import React from 'react';
import {
  Image,
  ImageStyle,
  StyleProp,
} from 'react-native';

type Props = {
  size?: number;
  style?: StyleProp<ImageStyle>;
  tintColor?: string;
};

export function LogoMark({
  size = 46,
  style,
  tintColor = '#FFFFFF',
}: Props) {
  return (
    <Image
      source={require('../assets/butterfly.png')}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size, tintColor,
        },
        style,
      ]}
    />
  );
}
export function Wordmark({width = 122, tintColor}: {width?: number; tintColor?: string}) {
  return <Image accessible accessibilityLabel="Plums" source={require('../assets/plums.png')}
    resizeMode="contain" style={{width,height:width*230/891,tintColor}}/>;
}
