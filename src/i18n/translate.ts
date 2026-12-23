import thai from "./th.json";
import { defaultLanguage, languageStorageKey, type Language } from "./preference";
export { defaultLanguage, languageStorageKey, parseLanguage, type Language } from "./preference";

const messages: Readonly<Record<string, string>> = thai;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = Object.entries(messages).filter(([key, value]) => key !== value && /\{\d+\}/.test(key)).map(([key, value]) => {
  const parts = key.split(/(\{\d+\})/);
  const names: string[] = [];
  const source = parts.map(part => /^\{\d+\}$/.test(part) ? (names.push(part), "([\\s\\S]*?)") : escape(part)).join("");
  return { matcher: new RegExp(`^${source}$`), names, value };
});
const cache = new Map<string, string>();

type Parameters = readonly unknown[];
const interpolate = (message: string, parameters: Parameters) => message.replace(/\{(\d+)\}/g, (token, index: string) => Number(index) < parameters.length ? String(parameters[Number(index)] ?? "") : token);

// Only explicit UI keys belong here. Parameter values are always displayed verbatim.
export function translate(message: string, language: Language, parameters?: Parameters): string;
export function translate<T>(message: T, language: Language, parameters?: Parameters): T;
export function translate(message: unknown, language: Language, parameters: Parameters = []): unknown {
  if (typeof message !== "string") return message;
  const key = message.trim();
  const result = language === "th" && Object.prototype.hasOwnProperty.call(messages, key) ? messages[key] : key;
  const translated = key ? message.slice(0, message.indexOf(key)) + result + message.slice(message.indexOf(key) + key.length) : message;
  return interpolate(translated, parameters);
}

// Known application feedback can contain interpolated IDs and filenames. Never
// use this path for record values, table cells, master names or API payloads.
export function translateFeedback<T>(message: T, language: Language): T;
export function translateFeedback(message: unknown, language: Language): unknown {
  if (language === "en" || typeof message !== "string" || !message.trim()) return message;
  const key = message.trim();
  const cached = cache.get(key);
  let result = Object.prototype.hasOwnProperty.call(messages, key) ? messages[key] : undefined;
  if (result === undefined && cached !== undefined) result = cached;
  if (result === undefined) {
    for (const pattern of patterns) {
      const match = pattern.matcher.exec(key);
      if (!match) continue;
      const parameters = new Map(pattern.names.map((name, index) => [name, match[index + 1]]));
      result = pattern.value.replace(/\{\d+\}/g, token => parameters.get(token) ?? token);
      break;
    }
  }
  if (cache.size >= 2048) cache.clear();
  cache.set(key, result ?? key);
  return result === undefined ? message : message.slice(0, message.indexOf(key)) + result + message.slice(message.indexOf(key) + key.length);
}

export function translator(language: Language) {
  function t(message: string, parameters?: Parameters): string;
  function t<T>(message: T, parameters?: Parameters): T;
  function t(message: unknown, parameters?: Parameters): unknown { return translate(message, language, parameters); }
  return t;
}

// Presentation only: APIs, IDs, form values and saved records never use this value.
let current: Language = defaultLanguage;
const listeners = new Set<() => void>();
export const getLanguage = (): Language => typeof window === "undefined" ? defaultLanguage : current;
export const subscribeLanguage = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function applyLanguage(language: Language) {
  if (current === language) return;
  current = language;
  listeners.forEach(listener => listener());
}
export function setLanguage(language: Language) {
  applyLanguage(language);
  try { window.localStorage.setItem(languageStorageKey, language); } catch { /* The switch still works in memory when storage is unavailable. */ }
}
export function translateCurrent(message: string, parameters?: Parameters): string;
export function translateCurrent<T>(message: T, parameters?: Parameters): T;
export function translateCurrent(message: unknown, parameters?: Parameters): unknown { return translate(message, getLanguage(), parameters); }
