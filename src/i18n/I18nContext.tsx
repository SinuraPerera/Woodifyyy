import React, { createContext, useCallback, useContext, useMemo } from 'react';
import type { LanguageCode } from '../types/karumate';
import { TRANSLATIONS } from './translations';

interface I18nContextValue {
  language: LanguageCode;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'en',
  t: (key) => TRANSLATIONS.en[key] ?? key,
});

export const I18nProvider: React.FC<{
  language: LanguageCode;
  children: React.ReactNode;
}> = ({ language, children }) => {
  const t = useCallback(
    (key: string): string => {
      return TRANSLATIONS[language]?.[key] ?? TRANSLATIONS.en[key] ?? key;
    },
    [language]
  );

  const value = useMemo(() => ({ language, t }), [language, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
