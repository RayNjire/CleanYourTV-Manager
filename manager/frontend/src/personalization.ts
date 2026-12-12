export const DEFAULT_PERSONALIZATION = {
    wallpaper: true,
    wallpaper_dim: 0,
    wallpaper_rotation_minutes: 0,
    wallpaper_order: "shuffle" as "shuffle" | "sequential",
    dock_opacity: 100,
    dock_band: true,
    columns: 5,
    rows_below_dock: 0,
    show_greeting: true,
    greeting_name: "",
    clock_format: "system" as "system" | "12" | "24",
    animations: true,
    advanced_effects: false,
    reduced_motion: false,
    ambient_glow: true,
    home_idle_clock_minutes: 0,
    clock_wallpaper: false,
    clock_wallpaper_dim: 50,
    clock_glow: true,
    back_opens_clock: false,
};
export type Personalization = typeof DEFAULT_PERSONALIZATION;

// Browser drafts are untrusted. Keep only upstream-supported keys and ranges.
export function readPersonalization(value: unknown): Personalization {
    const next = { ...DEFAULT_PERSONALIZATION };
    if (!value || typeof value !== "object" || Array.isArray(value))
        return next;
    const data = value as Record<string, unknown>;
    const ranges = {
        wallpaper_dim: [0, 90],
        wallpaper_rotation_minutes: [0, 1440],
        dock_opacity: [30, 100],
        columns: [1, 8],
        rows_below_dock: [0, 3],
        home_idle_clock_minutes: [0, 1440],
        clock_wallpaper_dim: [0, 90],
    } as const;
    for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
        const number = data[key];
        if (
            typeof number === "number" &&
            Number.isInteger(number) &&
            number >= ranges[key][0] &&
            number <= ranges[key][1]
        )
            next[key] = number;
    }
    for (const key of [
        "wallpaper",
        "dock_band",
        "show_greeting",
        "animations",
        "advanced_effects",
        "reduced_motion",
        "ambient_glow",
        "clock_wallpaper",
        "clock_glow",
        "back_opens_clock",
    ] as const) {
        if (typeof data[key] === "boolean") next[key] = data[key];
    }
    if (
        data.wallpaper_order === "shuffle" ||
        data.wallpaper_order === "sequential"
    )
        next.wallpaper_order = data.wallpaper_order;
    if (
        data.clock_format === "system" ||
        data.clock_format === "12" ||
        data.clock_format === "24"
    )
        next.clock_format = data.clock_format;
    if (typeof data.greeting_name === "string")
        next.greeting_name = data.greeting_name.slice(0, 80);
    return next;
}
