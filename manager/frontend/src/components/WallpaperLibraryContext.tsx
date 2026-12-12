import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useDevelopment } from "./DevelopmentContext";
import {
    formatWallpaperSize,
    isSupportedWallpaperData,
    MAX_ACTIVE_WALLPAPERS,
    RECOMMENDED_WALLPAPER_BYTES,
    SAMPLE_TV_WALLPAPER_IDS,
    SAMPLE_WALLPAPERS,
    toggleWallpaperSelection,
    validateWallpaperFile,
} from "../wallpapers";
import type { Wallpaper } from "../wallpapers";
import { readSetupDraft, SETUP_WALLPAPER_TARGET } from "../setupDraft";

type LibraryState = {
    wallpapers: Wallpaper[];
    importing: boolean;
    notice: string;
    importErrors: string[];
    setNotice: (message: string) => void;
    selection: (target: string | null) => string[];
    ensureSelection: (target: string) => void;
    replaceSelection: (target: string, ids: string[]) => void;
    select: (target: string, id: string) => void;
    trash: (item: Wallpaper) => void;
    restore: (item: Wallpaper) => void;
    importFiles: (files: FileList | File[] | null) => Promise<void>;
};
const LibraryContext = createContext<LibraryState | null>(null);

export function WallpaperLibraryProvider({
    children,
}: {
    children: ReactNode;
}) {
    const { mode } = useDevelopment();
    const [wallpapers, setWallpapers] = useState<Wallpaper[]>(() =>
        SAMPLE_WALLPAPERS.map((item) => ({ ...item })),
    );
    const [selections, setSelections] = useState<Record<string, string[]>>(
        () => ({
            [mode + ":" + SETUP_WALLPAPER_TARGET]: (
                readSetupDraft()?.wallpaperIds ?? []
            ).filter((id) => SAMPLE_WALLPAPERS.some((item) => item.id === id)),
        }),
    );
    const [importing, setImporting] = useState(false);
    const [notice, setNotice] = useState("");
    const [importErrors, setImportErrors] = useState<string[]>([]);
    const itemsRef = useRef(wallpapers);
    const selectionsRef = useRef(selections);
    const importingRef = useRef(false);
    const mounted = useRef(true);
    // shortcut: imports stay in tab memory, use managed files when the local service exists.
    const objectUrls = useRef(new Set<string>());
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
            objectUrls.current.clear();
        };
    }, []);

    function selection(target: string | null) {
        if (!target) return [];
        return (
            selections[mode + ":" + target] ??
            (mode === "demo" && target !== SETUP_WALLPAPER_TARGET
                ? SAMPLE_TV_WALLPAPER_IDS.filter((id) =>
                      wallpapers.some(
                          (item) => item.id === id && !item.trashed,
                      ),
                  )
                : [])
        );
    }
    function replaceSelection(target: string, ids: string[]) {
        const valid = [...new Set(ids)]
            .filter((id) =>
                itemsRef.current.some(
                    (item) => item.id === id && !item.trashed,
                ),
            )
            .slice(0, MAX_ACTIVE_WALLPAPERS);
        const next = { ...selectionsRef.current, [mode + ":" + target]: valid };
        selectionsRef.current = next;
        setSelections(next);
    }
    function ensureSelection(target: string) {
        if (selectionsRef.current[mode + ":" + target]) return;
        replaceSelection(
            target,
            target === SETUP_WALLPAPER_TARGET || mode !== "demo"
                ? []
                : SAMPLE_TV_WALLPAPER_IDS,
        );
    }
    function select(target: string, id: string) {
        try {
            const ids =
                selectionsRef.current[mode + ":" + target] ??
                (mode === "demo" && target !== SETUP_WALLPAPER_TARGET
                    ? SAMPLE_TV_WALLPAPER_IDS.filter((key) =>
                          itemsRef.current.some(
                              (item) => item.id === key && !item.trashed,
                          ),
                      )
                    : []);
            replaceSelection(target, toggleWallpaperSelection(ids, id));
            setNotice("");
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : "This selection could not be changed.",
            );
        }
    }
    function trash(item: Wallpaper) {
        const next = itemsRef.current.map((wallpaper) =>
            wallpaper.id === item.id
                ? { ...wallpaper, trashed: true }
                : wallpaper,
        );
        itemsRef.current = next;
        setWallpapers(next);
        const nextSelections = Object.fromEntries(
            Object.entries(selectionsRef.current).map(([target, ids]) => [
                target,
                ids.filter((id) => id !== item.id),
            ]),
        );
        selectionsRef.current = nextSelections;
        setSelections(nextSelections);
        setNotice(
            `${item.name} moved to Trash and removed from proposed collections. Your original file and TV contents were not changed.`,
        );
    }
    function restore(item: Wallpaper) {
        const next = itemsRef.current.map((wallpaper) =>
            wallpaper.id === item.id
                ? { ...wallpaper, trashed: false }
                : wallpaper,
        );
        itemsRef.current = next;
        setWallpapers(next);
        setNotice(
            `${item.name} restored. Select it again if you want it in a collection.`,
        );
    }
    async function importFiles(fileList: FileList | File[] | null) {
        if (!fileList?.length || importingRef.current) return;
        importingRef.current = true;
        setImporting(true);
        setImportErrors([]);
        setNotice("Reading the images you selected…");
        const errors: string[] = [];
        let added = 0,
            duplicates = 0,
            large = 0;
        try {
            for (const file of Array.from(fileList)) {
                if (!mounted.current) break;
                const problem = validateWallpaperFile(file);
                if (problem) {
                    errors.push(`${file.name}: ${problem}`);
                    continue;
                }
                try {
                    const bytes = await file.arrayBuffer();
                    if (!isSupportedWallpaperData(new Uint8Array(bytes)))
                        throw new Error(
                            "The file contents are not JPEG, PNG or WebP.",
                        );
                    const digest = await crypto.subtle.digest("SHA-256", bytes);
                    const hash = [...new Uint8Array(digest)]
                        .map((value) => value.toString(16).padStart(2, "0"))
                        .join("");
                    if (!mounted.current) break;
                    if (itemsRef.current.some((item) => item.hash === hash)) {
                        duplicates++;
                        continue;
                    }
                    // Decode sequentially so a folder cannot start hundreds of decoders together.
                    const bitmap = await createImageBitmap(file);
                    const { width, height } = bitmap;
                    bitmap.close();
                    if (!width || !height)
                        throw new Error(
                            "This image has no readable dimensions.",
                        );
                    if (!mounted.current) break;
                    const src = URL.createObjectURL(file);
                    objectUrls.current.add(src);
                    const next = [
                        ...itemsRef.current,
                        {
                            id: `import-${hash}`,
                            name: file.name,
                            src,
                            hash,
                            width,
                            height,
                            size: file.size,
                            imported: true,
                        },
                    ];
                    itemsRef.current = next;
                    setWallpapers(next);
                    added++;
                    if (file.size > RECOMMENDED_WALLPAPER_BYTES) large++;
                } catch (error) {
                    errors.push(
                        `${file.name}: ${error instanceof Error ? error.message : "This image could not be read."}`,
                    );
                }
            }
        } finally {
            importingRef.current = false;
            if (mounted.current) {
                setImporting(false);
                setImportErrors(errors);
                setNotice(
                    `${added} image${added === 1 ? "" : "s"} added. ${duplicates ? `${duplicates} duplicate(s) skipped; check Trash too. ` : ""}${large ? `${large} image(s) exceed the recommended ${formatWallpaperSize(RECOMMENDED_WALLPAPER_BYTES)}; consider a smaller copy. ` : ""}Originals stay unchanged. Nothing was sent to a TV.`,
                );
            }
        }
    }
    return (
        <LibraryContext.Provider
            value={{
                wallpapers,
                importing,
                notice,
                importErrors,
                setNotice,
                selection,
                ensureSelection,
                replaceSelection,
                select,
                trash,
                restore,
                importFiles,
            }}
        >
            {children}
        </LibraryContext.Provider>
    );
}

export function useWallpaperLibrary() {
    const library = useContext(LibraryContext);
    if (!library) throw new Error("The wallpaper library provider is missing.");
    return library;
}
