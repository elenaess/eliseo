import React from 'react';

import {Image, StyleSheet, View} from 'react-native';
import {Text} from './Typography';

import {
  colors,
} from '../theme';

type Props = {
  name: string;
  size?: number;
  accent?: string;
  uri?: string;
};

export function Avatar({
  name,
  size = 46,
  accent = colors.purple,
  uri,
}: Props) {
  const initial =
    (typeof name==='string'?name:'')
      .trim()
      .charAt(0)
      .toUpperCase() || 'P';

  if (uri) {
    return (
      <Image
        source={{
          uri,
        }}
        style={{
          width: size,
          height: size,
          borderRadius:
            size / 2,
        }}
        resizeMode="cover" resizeMethod="resize" fadeDuration={0}
      />
    );
  }

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,

          borderRadius:
            size / 2,

          backgroundColor:
            accent,
        },
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            fontSize:
              Math.max(
                14,
                size * 0.38,
              ),
          },
        ]}
      >
        {initial}
      </Text>
    </View>
  );
}

const styles =
  StyleSheet.create({
    avatar: {
      alignItems:
        'center',

      justifyContent:
        'center',
    },

    text: {
      color:
        colors.white,

      fontWeight:
        '800',
    },
  });