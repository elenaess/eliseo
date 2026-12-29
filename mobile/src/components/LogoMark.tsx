import React from 'react';
import {usePlums} from './Plums';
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
  const p = usePlums();
  const tint = tintColor || (p.light ? '#171614' : '#FFFFFF');
  return (
    <Image
      source={require('../assets/butterfly.png')}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size, tintColor: tint,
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
