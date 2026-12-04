import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_FONT_SCALE,
  DEFAULT_THEME,
  FONT_SCALE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  parseFontScale,
  parseTheme,
  persistFontScale,
  persistTheme,
  readStoredFontScale,
  readStoredTheme,
} from "@/lib/preferences";

describe("display preferences", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.className = "";
    delete document.documentElement.dataset["fontScale"];
  });

  it("falls back to dark theme and enlarged font scale for unknown values", () => {
    expect(parseTheme(null)).toBe(DEFAULT_THEME);
    expect(parseTheme("invalid")).toBe("dark");
    expect(parseFontScale(undefined)).toBe(DEFAULT_FONT_SCALE);
    expect(parseFontScale("huge")).toBe("large");
  });

  it("applies and persists light/dark theme classes on documentElement", () => {
    persistTheme("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(readStoredTheme()).toBe("light");

    persistTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.classList.contains("light")).toBe(false);
    expect(readStoredTheme()).toBe("dark");
  });

  it("applies and persists font scale dataset attribute", () => {
    persistFontScale("xlarge");
    expect(document.documentElement.dataset["fontScale"]).toBe("xlarge");
    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe("xlarge");
    expect(readStoredFontScale()).toBe("xlarge");
  });
});
