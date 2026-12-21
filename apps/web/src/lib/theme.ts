let themeVersion = 0;
export function currentThemeVersion() {
  return themeVersion;
}
export type Theme = "system" | "light" | "dark";
export function isTheme(value: unknown): value is Theme {
  return value === "system" || value === "light" || value === "dark";
}
export function applyTheme(theme: Theme, persist = true) {
  themeVersion++;
  document.documentElement.dataset.theme = theme;
  if (!persist) return;
  try {
    localStorage.setItem("mindflow-theme", theme);
  } catch {
    /* The server remains the source of truth. */
  }
}
export function applyCachedTheme() {
  try {
    const theme = localStorage.getItem("mindflow-theme");
    if (isTheme(theme)) document.documentElement.dataset.theme = theme;
  } catch {
    /* Storage may be unavailable. */
  }
}
export async function restoreTheme(signal: AbortSignal) {
  const version = themeVersion;
  try {
    const response = await fetch("/api/auth/theme", { credentials: "same-origin", signal });
    if (response.ok) {
      const profile: unknown = await response.json();
      if (
        !signal.aborted &&
        version === themeVersion &&
        profile &&
        typeof profile === "object" &&
        "theme" in profile &&
        isTheme(profile.theme)
      )
        applyTheme(profile.theme);
    }
  } catch {
    /* A signed-out or offline user keeps the cached theme. */
  }
}
