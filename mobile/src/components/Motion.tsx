import React from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import Svg, {Defs, RadialGradient, Stop, Circle, Path} from 'react-native-svg';
import {ui, usePlums} from './Plums';
import {useIsFocused} from '@react-navigation/native';
import {useStill, useLiveScreen} from './useStill';
export {useStill};
export function Orbit({orb = false, size = 28}: {orb?: boolean; size?: number}) {
  const active = useLiveScreen(),
    v = React.useRef(new Animated.Value(0)).current,
    still = useStill();
  React.useEffect(() => {
    if (!active || still || !orb) return;
    const loop = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration: 11500,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [v, still, orb, active]);
  if (!orb) return <Dots />;
  return (
    <Animated.View
      accessible={!orb}
      accessibilityLabel={orb ? undefined : 'Carregando'}
      style={[
        ui.center,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          transform: [{rotate: v.interpolate({inputRange: [0, 1], outputRange: ['0deg', '360deg']})}],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="pearl" cx="33%" cy="23%" r="78%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset=".22" stopColor="#E6DFFF" />
            <Stop offset=".54" stopColor="#A085ED" />
            <Stop offset=".84" stopColor="#462987" />
            <Stop offset="1" stopColor="#B6B2FA" />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="49" fill="url(#pearl)" stroke="#DED6FF" strokeWidth="1.4" />
        <Path
          d="M5 63 Q37 79 62 41 Q80 16 96 38 C80 31 72 64 48 72 Q22 81 5 63"
          fill="#FFFCF7"
          opacity=".9"
        />
        <Path d="M13 71 Q41 98 76 61 Q50 104 13 71" fill="#C3CCFF" />
        <Path d="M13 30 Q28 5 58 10 Q29 11 13 30" fill="#FFF" />
      </Svg>
    </Animated.View>
  );
}
export function Reveal({children}: {children: React.ReactNode}) {
  const focus = useIsFocused(),
    still = useStill(),
    v = React.useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    if (!focus || still) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 195,
      isInteraction: false,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [focus, still, v]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: v.interpolate({inputRange: [0, 1], outputRange: [0.35, 1]}),
        transform: [
          {scale: v.interpolate({inputRange: [0, 1], outputRange: [0.972, 1]})},
          {translateX: v.interpolate({inputRange: [0, 1], outputRange: [23, 0]})},
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

function Dots() {
  const active = useLiveScreen();
  const p = usePlums(),
    still = useStill(),
    [ready, set] = React.useState(false),
    v = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const timer = setTimeout(() => set(true), 240);
    return () => clearTimeout(timer);
  }, []);
  React.useEffect(() => {
    if (!active || !ready || still) return;
    const loop = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration: 870,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [v, ready, still, active]);
  if (!ready) return null;
  return (
    <View
      accessible
      accessibilityLabel="Carregando"
      style={[
        ui.row,
        {
          gap: 5,
          paddingHorizontal: 10,
          height: 26,
          borderRadius: 14,
          alignSelf: 'center',
          backgroundColor: p.light ? '#38383D' : 'transparent',
        },
      ]}
    >
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          style={{
            height: 6,
            width: 6,
            borderRadius: 3,
            backgroundColor: 'white',
            opacity: still
              ? 1
              : v.interpolate({
                  inputRange: [0, 0.22 + i * 0.17, 0.44 + i * 0.17, 1],
                  outputRange: [0.32, 1, 0.32, 0.32],
                }),
          }}
        />
      ))}
    </View>
  );
}
