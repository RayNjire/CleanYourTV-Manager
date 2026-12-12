export type ThemePreference = "dark" | "light" | "system";

export function resolveTheme(
    preference: string | null,
    systemDark: boolean,
): "dark" | "light" {
    if (preference === "light") return "light";
    if (preference === "system") return systemDark ? "dark" : "light";
    return "dark";
}

export function readThemePreference(): ThemePreference {
    try {
        const saved = localStorage.getItem("cytv-theme");
        if (saved === "light" || saved === "system") return saved;
    } catch {
        /* A blocked storage area must not prevent the app from opening. */
    }
    return "dark";
}
