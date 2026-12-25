import 'i18next';
import type en from '../../public/locales/en.json';

declare module 'i18next' {
  /** Makes the type check fail on a key that is not in `en.json`. */
  interface CustomTypeOptions {
    defaultNS: 'translation';
    keySeparator: false;
    resources: { translation: typeof en };
  }
}
