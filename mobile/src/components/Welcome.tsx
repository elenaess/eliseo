import React from 'react';
import {Animated, View, Pressable, Image, ScrollView, StyleSheet} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Text} from './Typography';
import {LogoMark} from './LogoMark';
import {Touch, ui} from './Plums';
import {useLiveScreen} from './useStill';
import {Orbit, useStill} from './Motion';
import {t} from '../i18n';
const slides = [
  require('../assets/campus5940841.jpg'),
  require('../assets/campus4778664.jpg'),
  require('../assets/campus1370295.jpg'),
];
export function Welcome({
  google,
  email,
  signup,
  busy,
  error,
}: {
  google: () => void;
  email: () => void;
  signup: () => void;
  busy: boolean;
  error: string;
}) {
  const live = useLiveScreen(),
    safe = useSafeAreaInsets(),
    still = useStill(),
    v = React.useRef(new Animated.Value(1)).current,
    [page, set] = React.useState(0);
  React.useEffect(() => {
    if (still || !live || busy) return;
    const id = setInterval(() => set((x) => (x + 1) % 3), 6200);
    return () => clearInterval(id);
  }, [still, live, busy]);
  const previous = React.useRef(page);
  React.useEffect(() => {
    if (still || !live || previous.current === page) {
      v.setValue(1);
      return;
    }
    previous.current = page;
    v.setValue(0);
    const a = Animated.timing(v, {toValue: 1, duration: 420, useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [page, still, v, live]);
  return (
    <View style={{flex: 1, backgroundColor: '#191816'}}>
      {live && !still && (
        <Image
          source={slides[(page + 2) % 3]}
          style={[StyleSheet.absoluteFill, {width: '100%', height: '100%'}]}
          resizeMethod="resize"
          resizeMode="cover"
          accessible={false}
        />
      )}
      <Animated.Image
        source={slides[page]}
        accessible={false}
        resizeMethod="resize"
        resizeMode="cover"
        style={[
          StyleSheet.absoluteFill,
          {
            width: '100%',
            height: '100%',
            opacity: v,
            transform: [{scale: v.interpolate({inputRange: [0, 1], outputRange: [1.045, 1]})}],
          },
        ]}
      />
      <LinearGradient
        colors={['#1615144D', '#19181634', '#191816E0', '#191816']}
        locations={[0, 0.35, 0.68, 0.96]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          paddingTop: safe.top + 32,
          paddingBottom: safe.bottom + 20,
          paddingHorizontal: 21,
        }}
      >
        <View
          accessible
          accessibilityLabel="Plums"
          style={[ui.center, {flex: 1, minHeight: 170, width: '100%'}]}
        >
          <LogoMark size={164} style={{tintColor: 'white'}} />
        </View>
        <View style={{width: '100%', maxWidth: 420, gap: 10}}>
          <Text
            style={{
              fontWeight: '700',
              textAlign: 'center',
              fontSize: 26,
              lineHeight: 31,
              color: '#FFFBFA',
              letterSpacing: -0.8,
            }}
          >
            Sua vida acadêmica,{'\n'}em boa companhia.
          </Text>
          <View style={[ui.row, ui.center, {gap: 5, marginBottom: 18, marginTop: 6}]}>
            {slides.map((_, i) => (
              <SlideBar key={i} active={page === i} still={still} />
            ))}
          </View>
          {!!error && (
            <Text accessibilityLiveRegion="polite" style={{color: '#FFBBCC', textAlign: 'center'}}>
              {error}
            </Text>
          )}
          <Touch
            accessibilityRole="button"
            disabled={busy}
            onPress={google}
            style={({pressed}) => [
              ui.button,
              {backgroundColor: pressed ? '#EBE9E6' : 'white', minHeight: 52, borderRadius: 28},
            ]}
          >
            {busy ? (
              <Orbit />
            ) : (
              <Image source={require('../assets/google-g.png')} style={{width: 20, height: 20}} />
            )}
            <Text style={{fontWeight: '700', fontSize: 16, color: '#15121D'}}>
              {t('auth.continueGoogle')}
            </Text>
          </Touch>
          <Touch
            accessibilityRole="button"
            disabled={busy}
            onPress={email}
            style={[ui.button, {borderWidth: 1, borderColor: '#FFFFFF66', minHeight: 52, borderRadius: 28}]}
          >
            <Text style={{color: 'white', fontWeight: '700', fontSize: 16}}>Entrar com e-mail e senha</Text>
          </Touch>
          <Touch accessibilityRole="button" disabled={busy} onPress={signup} style={ui.button}>
            <Text style={{color: '#EAE4FF', fontWeight: '700', fontSize: 15}}>
              {t('auth.createAccount')}
            </Text>
          </Touch>
        </View>
      </ScrollView>
    </View>
  );
}

function SlideBar({active, still}: {active: boolean; still: boolean}) {
  const v = React.useRef(new Animated.Value(active ? 1 : 0)).current;
  React.useEffect(() => {
    const a = Animated.timing(v, {
      toValue: active ? 1 : 0,
      duration: still ? 0 : 175,
      useNativeDriver: true,
      isInteraction: false,
    });
    a.start();
    return () => a.stop();
  }, [v, active, still]);
  return (
    <Animated.View
      style={{
        height: 4,
        borderRadius: 3,
        backgroundColor: 'white',
        opacity: v.interpolate({inputRange: [0, 1], outputRange: [0.4, 1]}),
        width: 22,
        transform: [{scaleX: v.interpolate({inputRange: [0, 1], outputRange: [0.28, 1]})}],
      }}
    />
  );
}
