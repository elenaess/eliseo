import pt from './locales/pt-BR';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';

export const LANGUAGE_OPTIONS = [
  {code: 'pt-BR', label: 'Português (Brasil)'},
  {code: 'en', label: 'English'},
  {code: 'es', label: 'Español'},
  {code: 'fr', label: 'Français'},
] as const;
export type Language = typeof LANGUAGE_OPTIONS[number]['code'];
export const SUPPORTED_LANGUAGES = LANGUAGE_OPTIONS.map(option => option.code);
export const LANGUAGE_STORAGE_KEY = 'psiu.language';
export const LEGACY_LANGUAGE_STORAGE_KEY = 'eliseo.language';
export const catalogs = {'pt-BR': pt, en, es, fr};
export type TranslationValues = Record<string, unknown>;

export function normalizeLanguage(input: unknown): Language {
  const code = String(input ?? '').trim().replace('_', '-').toLowerCase();
  for (const prefix of ['pt', 'en', 'es', 'fr'] as const)
    if (code === prefix || code.startsWith(prefix + '-')) return prefix === 'pt' ? 'pt-BR' : prefix;
  return 'pt-BR';
}

export function detectDeviceLanguage(): Language {
  try { return normalizeLanguage(Intl.DateTimeFormat().resolvedOptions().locale); }
  catch { return 'pt-BR'; }
}

function lookup(object: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((current, segment) =>
    current != null && typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, segment)
      ? (current as Record<string, unknown>)[segment]
      : undefined, object);
}

export function resolvePluralCategory(language: Language, count: number): string {
  try {
    if (typeof Intl.PluralRules === 'function') return new Intl.PluralRules(language).select(count);
  } catch {}
  return count === 1 ? 'one' : 'other';
}

export function translate(language: Language, key: string, values: TranslationValues = {}): string {
  const read = (k: string) => {
    const local = lookup(catalogs[language], k);
    if (typeof local === 'string') return local;
    const fallback = lookup(pt, k);
    return typeof fallback === 'string' ? fallback : undefined;
  };
  let result: string | undefined;
  if (typeof values.count === 'number') {
    const category = resolvePluralCategory(language, values.count);
    result = read(key + '_' + category) ?? (category !== 'other' ? read(key + '_other') : undefined);
  }
  result ??= read(key) ?? key;
  return result.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, name: string) => {
    const value = lookup(values, name);
    return value == null ? match : String(value);
  });
}
