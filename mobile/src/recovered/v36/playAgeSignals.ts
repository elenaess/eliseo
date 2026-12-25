import {NativeModules} from 'react-native';
import type {PlayAgeSignal} from './policy';

/** Native module name/method recovered from the APK. No fake result on missing bridge. */
type AgeSignalsModule = {requestAndCheck(): Promise<PlayAgeSignal>};
let inFlight: Promise<PlayAgeSignal> | undefined;
export function requestPlayAgeSignal(): Promise<PlayAgeSignal> {
  const bridge = NativeModules.PsiuAgeSignals as AgeSignalsModule | undefined;
  if (typeof bridge?.requestAndCheck !== 'function') {
    return Promise.reject(Object.assign(new Error('Native age signals module unavailable'), {code: 'NATIVE_MODULE_MISSING'}));
  }
  if (!inFlight) {
    inFlight = Promise.resolve().then(() => bridge.requestAndCheck()).finally(() => { inFlight = undefined; });
  }
  return inFlight;
}
