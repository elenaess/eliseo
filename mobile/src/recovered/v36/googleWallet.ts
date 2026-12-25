import { NativeModules, Platform } from 'react-native';

type WalletBridge = { isAvailable(): Promise<boolean>; savePass(passJson: string): Promise<boolean> };
function bridge(): WalletBridge | undefined {
  const native = Platform.OS === 'android' ? NativeModules.EliseoGoogleWallet as WalletBridge | undefined : undefined;
  return typeof native?.isAvailable === 'function' && typeof native?.savePass === 'function' ? native : undefined;
}

/** Only true when the actual SDK reports availability. */
export async function isGoogleWalletAvailable(): Promise<boolean> {
  const native = bridge();
  return native ? (await native.isAvailable()) === true : false;
}

/** Use only a pass provided by the authorized event/issuer flow. Does not create passes. */
export async function saveGoogleWalletPass(passJson: string): Promise<boolean> {
  const native = bridge();
  if (!native) throw new Error('Integração Google Wallet indisponível.');
  if (!passJson.trim()) throw new Error('Passe ausente.');
  if (!(await native.isAvailable())) throw new Error('Google Wallet indisponível neste aparelho.');
  return (await native.savePass(passJson)) === true;
}
