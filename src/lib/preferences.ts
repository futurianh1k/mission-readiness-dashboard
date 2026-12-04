export type ThemeMode = "dark" | "light";
export type FontScale = "normal" | "large" | "xlarge";

export const THEME_STORAGE_KEY = "mil-logix-theme";
export const FONT_SCALE_STORAGE_KEY = "mil-logix-font-scale";

export const DEFAULT_THEME: ThemeMode = "dark";
export const DEFAULT_FONT_SCALE: FontScale = "large";

export const fontScaleMeta: Record<FontScale, { label: string; short: string }> = {
  normal: { label: "기본", short: "A" },
  large: { label: "크게", short: "A+" },
  xlarge: { label: "더 크게", short: "A++" },
};

export function parseTheme(value: string | null | undefined): ThemeMode {
  return value === "light" || value === "dark" ? value : DEFAULT_THEME;
}

export function parseFontScale(value: string | null | undefined): FontScale {
  return value === "normal" || value === "large" || value === "xlarge" ? value : DEFAULT_FONT_SCALE;
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;
}

export function applyFontScale(scale: FontScale): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset["fontScale"] = scale;
}

export function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function readStoredFontScale(): FontScale {
  if (typeof window === "undefined") return DEFAULT_FONT_SCALE;
  try {
    return parseFontScale(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_FONT_SCALE;
  }
}

export function persistTheme(theme: ThemeMode): void {
  applyTheme(theme);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function persistFontScale(scale: FontScale): void {
  applyFontScale(scale);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, scale);
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

/** Runs synchronously in <head> before paint to prevent theme/font flash. */
export const preferenceInitScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var m=t==="light"||t==="dark"?t:${JSON.stringify(DEFAULT_THEME)};d.classList.toggle("dark",m==="dark");d.classList.toggle("light",m==="light");d.style.colorScheme=m;var f=localStorage.getItem(${JSON.stringify(FONT_SCALE_STORAGE_KEY)});d.dataset.fontScale=f==="normal"||f==="large"||f==="xlarge"?f:${JSON.stringify(DEFAULT_FONT_SCALE)};}catch(e){}})();`;
