import * as Keychain from 'react-native-keychain';
import {providers,type Config} from './plumaEngine';
export * from './plumaEngine';
const service = (uid: string) => ({service: 'plums.pluma.' + uid});
export async function readConfig(uid: string): Promise<Config> {
  if (!uid) throw Error('session');
  const value = await Keychain.getGenericPassword(service(uid));
  if (!value) return {mode: 'Medium', keys: {}};
  const data = JSON.parse(value.password);
  const keys: Config["keys"] = {};
  for(const name of providers) if(data.keys?.[name]) keys[name]=data.keys[name];
  const mode =
    ['Fast','Medium','High'].includes(data.mode)
      ? data.mode
      : data.mode === 'Gemini'
      ? 'Fast'
      : data.mode === 'Groq'
      ? 'High'
      : 'Medium';
  return {mode, keys};
}
export async function writeConfig(uid: string, config: Config) {
  if (!uid) throw Error('session');
  if (!providers.some((k) => config.keys[k])) {
    await Keychain.resetGenericPassword(service(uid));
    return;
  }
  if (!(await Keychain.setGenericPassword('pluma', JSON.stringify(config), service(uid))))
    throw Error('storage');
}
