import i18next from 'i18next';
import HttpBackend from 'i18next-http-backend';
import { Settings } from 'luxon';
import { initReactI18next } from 'react-i18next';

/** Language of the UI, and the language for a text that a different language does not have. */
const DEFAULT_LANGUAGE = 'en';

i18next.on('languageChanged', (language) => {
  // Relative times, such as "2 hours ago", use the language of the UI
  Settings.defaultLocale = language;
});

/** Resolves when the texts are loaded. It also resolves when they cannot be loaded, then the UI shows the keys. */
export const i18nReady = i18next
  .use(HttpBackend)
  .use(initReactI18next)
  .init({
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    // The keys in the file are flat, the dots are part of the key
    keySeparator: false,
    backend: { loadPath: '/locales/{{lng}}.json' },
    // React escapes the texts
    interpolation: { escapeValue: false },
    // The page renders after the texts are loaded, and has no Suspense
    react: { useSuspense: false },
  });
