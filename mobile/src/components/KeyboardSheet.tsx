import React from 'react';
import {Animated, BackHandler, KeyboardAvoidingView, Platform, StyleSheet} from 'react-native';
import {useStill} from './Motion';

// Stay in the activity window so the same IME insets apply to the sheet.
export function KeyboardSheet({
  visible,
  onRequestClose,
  children,
}: React.PropsWithChildren<{
  visible: boolean;
  onRequestClose: () => void;
  transparent?: boolean;
  animationType?: string;
}>) {
  const y = React.useRef(new Animated.Value(0)).current,
    still = useStill();
  React.useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onRequestClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onRequestClose]);
  React.useLayoutEffect(() => {
    if (!visible || still) return;
    y.setValue(32);
    const animation = Animated.timing(y, {toValue: 0, duration: 185,isInteraction:false, useNativeDriver: true});
    animation.start();
    return () => animation.stop();
  }, [visible, still, y]);
  if (!visible) return null;
  return (
    <Animated.View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, {zIndex: 30, transform: [{translateY: still ? 0 : y}]}]}
    >
      <KeyboardAvoidingView style={{flex: 1}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {children}
      </KeyboardAvoidingView>
    </Animated.View>
  );
}
