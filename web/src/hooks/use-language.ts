import { useSyncExternalStore } from 'react';

import {
  currentLanguage,
  type Language,
  setLanguage,
  subscribeLanguage,
} from '@/lib/i18n';

export const useLanguage = (): [Language, (language: Language) => void] => {
  const language = useSyncExternalStore(subscribeLanguage, currentLanguage);

  return [language, setLanguage];
};
