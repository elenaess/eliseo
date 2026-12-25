import { NativeModules, Platform } from 'react-native';
import { createCallForegroundCoordinator, type CallServiceBridge } from './callForeground';

const bridge = Platform.OS === 'android'
  ? NativeModules.EliseoCallService as CallServiceBridge | undefined
  : undefined;
export const nativeCallService = createCallForegroundCoordinator(
  bridge && typeof bridge.start === 'function' && typeof bridge.stop === 'function'
    && typeof bridge.setSpeakerphone === 'function' ? bridge : undefined,
);
