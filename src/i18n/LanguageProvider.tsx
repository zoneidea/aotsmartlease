"use client";

import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { applyLanguage, defaultLanguage, getLanguage, languageStorageKey, parseLanguage, setLanguage, subscribeLanguage, translator, translateFeedback } from "./translate";

export function useI18n() {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage, () => defaultLanguage);
  const t = useMemo(() => translator(language), [language]);
  const feedback = useMemo(() => <T,>(message: T) => translateFeedback(message, language), [language]);
  return { language, t, feedback, setLanguage };
}

export default function LanguageProvider({ children }: { children: ReactNode }) {
  const { language, t } = useI18n();
  useEffect(() => {
    try { applyLanguage(parseLanguage(localStorage.getItem(languageStorageKey))); } catch { /* Keep the default when browser storage is blocked. */ }
    const sync = (event: StorageEvent) => {
      try {
        if (event.storageArea === localStorage && (event.key === languageStorageKey || event.key === null)) applyLanguage(parseLanguage(event.newValue));
      } catch { /* Other tabs cannot synchronize when browser storage is blocked. */ }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t("DMK Commercial Space Management");
  }, [language, t]);
  return children;
}

export function LanguageSwitcher() {
  const { language, t, setLanguage } = useI18n();
  return <div className="language-switch" role="group" aria-label={t("Language")}>
    <button type="button" lang="th" aria-label="ภาษาไทย (TH)" aria-pressed={language === "th"} onClick={() => setLanguage("th")}>TH</button>
    <button type="button" lang="en" aria-label="English (EN)" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
  </div>;
}
