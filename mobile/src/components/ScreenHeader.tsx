import {usePlums} from '../components/Plums';
import React, {ReactNode} from 'react';
import {StyleSheet, View} from 'react-native';
import {Text} from './Typography';

import {colors as baseColors, spacing} from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
};

export function ScreenHeader({
  title,
  subtitle,
  left,
  right,
}: Props) {
  const skin=usePlums();
  const colors=React.useMemo(()=>({...baseColors,...skin,blue:skin.accent,red:skin.danger}),[skin]);
  const styles=React.useMemo(()=>makeStyles(colors),[colors]);

  return (
    <View style={styles.root}>
      <View style={styles.side}>{left}</View>

      <View style={styles.center}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={1} style={styles.subtitle}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const makeStyles = (colors:typeof baseColors) => StyleSheet.create({
  root: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  side: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  right: {
    alignItems: 'flex-end',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  subtitle: {
    marginTop: 2,
    color: colors.muted,
    fontSize: 13,
    fontWeight: '500',
  },
});
