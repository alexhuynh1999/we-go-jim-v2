import type { AppSettings, DarkModeSetting, WeightUnit } from "./types";
import { storable } from "./storage-serializer";

const STORAGE_KEY = "we-go-jim-settings";

/**
 * Storable shape — matches AppSettings without defaults injected.
 */
export interface PersistedSettings {
  restTimerSeconds?: number;
  weightUnit?: WeightUnit;
  darkMode?: DarkModeSetting;
}

const DEFAULT_REST_TIMER = 150;
const DEFAULT_DARK_MODE: DarkModeSetting = "system";

/**
 * Coerces an untrusted/partial settings object into a valid AppSettings,
 * filling missing or invalid values with defaults. Used when loading from
 * storage, resetting, and importing a backup (whose settings are untrusted).
 */
export function normalizeSettings(
  raw: PersistedSettings,
  locale: string = typeof navigator !== "undefined"
    ? navigator.language
    : "en-US",
): AppSettings {
  const restTimerSeconds =
    typeof raw.restTimerSeconds === "number" &&
    !Number.isNaN(raw.restTimerSeconds)
      ? Math.max(0, Math.floor(raw.restTimerSeconds))
      : DEFAULT_REST_TIMER;

  const weightUnit =
    raw.weightUnit !== undefined && isWeightUnit(raw.weightUnit)
      ? raw.weightUnit
      : getDefaultWeightUnit(locale);

  const darkMode =
    raw.darkMode !== undefined && isDarkModeSetting(raw.darkMode)
      ? raw.darkMode
      : DEFAULT_DARK_MODE;

  return { restTimerSeconds, weightUnit, darkMode };
}

/**
 * Returns a fresh set of default settings for the given (or inferred) locale.
 * Used when nothing is stored and when the user clears all data.
 */
export function defaultSettings(
  locale: string = typeof navigator !== "undefined"
    ? navigator.language
    : "en-US",
): AppSettings {
  return normalizeSettings({}, locale);
}

/**
 * Returns the default weight unit based on locale.
 * US/Imperial locales → lb, everything else → kg.
 */
export function getDefaultWeightUnit(
  locale: string = "en-US",
): WeightUnit {
  // US locale and related imperial-using regions default to lb
  const imperialLocales = ["en-US", "en-UK", "en-GB", "en-CA"];
  const lang = locale.slice(0, 5);
  return imperialLocales.includes(lang) ? "lb" : "kg";
}

function isWeightUnit(v: unknown): v is WeightUnit {
  return v === "kg" || v === "lb";
}

function isDarkModeSetting(v: unknown): v is DarkModeSetting {
  return v === "light" || v === "dark" || v === "system";
}

/**
 * Load settings from localStorage, merging with defaults.
 * Pass a locale string to infer default weightUnit when not stored.
 */
export function loadSettings(
  locale: string = typeof navigator !== "undefined"
    ? navigator.language
    : "en-US",
): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings(locale);
    return normalizeSettings(JSON.parse(raw) as PersistedSettings, locale);
  } catch {
    return defaultSettings(locale);
  }
}

/**
 * Persist settings to localStorage.
 */
export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      storable({
        restTimerSeconds: settings.restTimerSeconds,
        weightUnit: settings.weightUnit,
        darkMode: settings.darkMode,
      }),
    ),
  );
}