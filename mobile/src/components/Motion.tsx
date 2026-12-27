import React from 'react';
import {Animated, Easing, StyleSheet, View, AccessibilityInfo} from 'react-native';
import Svg, {Defs, RadialGradient, Stop, Circle, Path} from 'react-native-svg';
import {ui, usePlums} from './Plums';
import {useIsFocused} from '@react-navigation/native';
export function useStill() {
  const [still, set] = React.useState(false);
  React.useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(set)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => sub.remove();
  }, []);
  return still;
}
export function Orbit({orb = false, size = 28}: {orb?: boolean; size?: number}) {
  const p = usePlums(),
    v = React.useRef(new Animated.Value(0)).current,
    still = useStill();
  React.useEffect(() => {
    if (still || !orb) return;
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
  }, [v, still, orb]);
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
      {orb ? (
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
      ) : (
        <Butterfly size={size} />
      )}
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
      duration: 98,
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

export function Butterfly({size = 44}: {size?: number}) {
  const p = usePlums(),
    still = useStill(),
    v = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (still) return;
    const beat = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration: 155,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      })
    );
    beat.start();
    return () => beat.stop();
  }, [v, still]);
  const fold = v.interpolate({inputRange: [0, 0.45, 1], outputRange: [1, 0.37, 1]});
  const rise = v.interpolate({inputRange: [0, 0.45, 1], outputRange: [0, -size * 0.13, 0]});
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        flexDirection: 'row',
        transform: [{translateY: rise}, {rotate: '-14deg'}],
      }}
    >
      {[0, 1].map((i) => (
        <Animated.View
          key={i}
          style={{
            width: size / 2,
            height: size,
            overflow: 'hidden',
            transform: [
              {translateX: i ? -size / 4 : size / 4},
              {scaleX: fold},
              {translateX: i ? size / 4 : -size / 4},
            ],
          }}
        >
          <Animated.Image
            source={require('../assets/butterfly.png')}
            resizeMode="contain"
            style={{width: size, height: size, marginLeft: i ? -size / 2 : 0, tintColor: p.text}}
          />
        </Animated.View>
      ))}
    </Animated.View>
  );
}
