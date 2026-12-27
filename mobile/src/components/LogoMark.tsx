import React from 'react';
import {
  Image,
  ImageStyle,
  StyleProp,
} from 'react-native';

type Props = {
  size?: number;
  style?: StyleProp<ImageStyle>;
};

export function LogoMark({
  size = 46,
  style,
}: Props) {
  return (
    <Image
      source={require('../assets/butterfly.png')}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size, transform:[{translateX:size*.105},{translateY:-size*.045}],
        },
        style,
      ]}
    />
  );
}
export function Wordmark({width = 122}: {width?: number}) {
  return <Image accessible accessibilityLabel="Plums" source={require('../assets/plums.png')}
    resizeMode="contain" style={{width,height:width*230/891}}/>;
}
