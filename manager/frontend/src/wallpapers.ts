import { BUNDLED_WALLPAPERS } from "./themeWallpapers.ts";

export const MAX_ACTIVE_WALLPAPERS = 100;
export const MAX_WALLPAPER_BYTES = 10 * 1024 * 1024;
export const RECOMMENDED_WALLPAPER_BYTES = 300_000;

export function formatWallpaperSize(bytes: number): string {
    return bytes >= 1_000_000
        ? `${(bytes / 1_000_000).toFixed(2)} MB`
        : `${Math.ceil(bytes / 1_000)} KB`;
}

export interface Wallpaper {
    id: string;
    name: string;
    src: string;
    hash: string;
    width: number;
    height: number;
    size: number;
    imported?: boolean;
    trashed?: boolean;
    theme?: string;
    themes?: string[];
    credits?: string;
}

export const SAMPLE_WALLPAPERS: Wallpaper[] = BUNDLED_WALLPAPERS;

export const SAMPLE_TV_WALLPAPER_IDS = [
    "tidal",
    "valley-mist",
    "coastal-train",
    "istanbul-evening",
];

export function validateWallpaperFile(file: {
    name: string;
    size: number;
    type: string;
}): string | null {
    if (!/\.(jpe?g|png|webp)$/i.test(file.name))
        return "Choose a JPEG, PNG, or WebP image.";
    if (!Number.isFinite(file.size) || file.size <= 0)
        return "This file is empty or has an invalid size.";
    if (file.size > MAX_WALLPAPER_BYTES)
        return `Images must be ${formatWallpaperSize(MAX_WALLPAPER_BYTES)} or smaller.`;
    if (
        file.type &&
        !["image/jpeg", "image/png", "image/webp"].includes(
            file.type.toLowerCase(),
        )
    ) {
        return "Choose a JPEG, PNG, or WebP image.";
    }
    return null;
}

export function isSupportedWallpaperData(bytes: Uint8Array): boolean {
    return (
        (bytes.length >= 3 &&
            bytes[0] === 0xff &&
            bytes[1] === 0xd8 &&
            bytes[2] === 0xff) ||
        (bytes.length >= 8 &&
            [137, 80, 78, 71, 13, 10, 26, 10].every(
                (value, i) => bytes[i] === value,
            )) ||
        (bytes.length >= 12 &&
            String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
            String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP")
    );
}

// Removing is always allowed; adding at the limit throws and leaves the caller's selection unchanged.
export function toggleWallpaperSelection(ids: string[], id: string): string[] {
    const unique = [...new Set(ids)];
    if (unique.includes(id))
        return unique.filter((selectedId) => selectedId !== id);
    if (unique.length >= MAX_ACTIVE_WALLPAPERS)
        throw new Error(
            "A TV can have at most 100 active wallpapers in total. Deselect one before choosing another.",
        );
    return [...unique, id];
}

export function buildSyncPlan(currentIds: string[], selectedIds: string[]) {
    const current = [...new Set(currentIds)];
    const selected = [...new Set(selectedIds)];
    return {
        additions: selected.filter((id) => !current.includes(id)),
        removals: current.filter((id) => !selected.includes(id)),
        unchanged: selected.filter((id) => current.includes(id)),
    };
}
