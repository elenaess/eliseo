import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';
import {
  detectDeviceLanguage, LANGUAGE_STORAGE_KEY, LEGACY_LANGUAGE_STORAGE_KEY,
  LANGUAGE_OPTIONS, normalizeLanguage, resolvePluralCategory as plural,
  translate, type Language, type TranslationValues,
} from './core';

export * from './core';
let currentLanguage: Language = 'pt-BR';
let initializing: Promise<void> | undefined;
let revision = 0;
let writeQueue = Promise.resolve();
function persistLanguage(language: Language): Promise<void> {
  const write = writeQueue.then(() => AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language));
  writeQueue = write.catch(() => {});
  return write;
}
const listeners = new Set<() => void>();

export function getCurrentLanguage(): Language { return currentLanguage; }
export function getSupportedLanguages() { return LANGUAGE_OPTIONS; }
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(language: Language) {
  if (language === currentLanguage) return;
  currentLanguage = language;
  for (const listener of Array.from(listeners)) listener();
}

export function initializeI18n(): Promise<void> {
  if (!initializing) {
    const initialRevision = revision;
    initializing = (async () => {
      try {
        const primary = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
        const legacy = primary == null ? await AsyncStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY) : null;
        if (revision !== initialRevision) return;
        const language = primary != null || legacy != null
          ? normalizeLanguage(primary ?? legacy) : detectDeviceLanguage();
        publish(language);
        if (primary == null) await persistLanguage(language);
      } catch {
        if (revision === initialRevision) publish(detectDeviceLanguage());
      }
    })();
  }
  return initializing;
}

export async function setLanguage(value: unknown): Promise<void> {
  ++revision;
  const language = normalizeLanguage(value);
  publish(language);
  await persistLanguage(language);
}
export function useI18nVersion() {
  return useSyncExternalStore(subscribeLanguage, getCurrentLanguage, getCurrentLanguage);
}
export function t(key: string, values: TranslationValues = {}): string {
  return translate(currentLanguage, key, values);
}
export function resolvePluralCategory(count: number) { return plural(currentLanguage, count); }
export function formatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(currentLanguage, options).format(value);
}
export function formatCurrency(value: number, currency = 'BRL') {
  return formatNumber(value, {style: 'currency', currency});
}
export function formatDate(value: Date | string | number, options?: Intl.DateTimeFormatOptions) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(currentLanguage, options).format(date);
}
