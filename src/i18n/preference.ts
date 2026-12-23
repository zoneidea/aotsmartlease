export type Language = "en" | "th";
export const languageStorageKey = "dmk-language-v1";
export const defaultLanguage: Language = "en";
export const parseLanguage = (value: unknown): Language => value === "th" ? "th" : "en";
