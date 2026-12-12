import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useDevelopment } from "./DevelopmentContext";
import {
    advanceDemo,
    cancelDemo,
    enqueueDemo,
    isUnfinished,
    unfinishedFor,
} from "../sync";
import type { SyncJob } from "../sync";
import { readPersonalization } from "../personalization";
import type { Personalization } from "../personalization";
import { SAMPLE_TV_WALLPAPER_IDS } from "../wallpapers";

type SyncState = {
    jobs: SyncJob[];
    openDetails: () => void;
    detailsOpen: boolean;
    closeDetails: () => void;
    startWallpapers: (
        targetId: string,
        targetName: string,
        ids: string[],
    ) => string;
    startSettings: (
        targetId: string,
        targetName: string,
        settings: Personalization,
    ) => string;
    fail: (id: string) => void;
    retry: (id: string) => void;
    cancel: (id: string) => void;
    blocked: (targetId: string) => boolean;
    inventory: (targetId: string) => string[];
    draft: (targetId: string) => Personalization;
    saveDraft: (targetId: string, value: Personalization) => void;
    storageError: boolean;
    homeDefault: (targetId: string) => "original" | "new";
    setHomeDefault: (targetId: string, value: "original" | "new") => void;
};
const Context = createContext<SyncState | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
    const { mode, canDevelop } = useDevelopment();
    const [jobs, setJobs] = useState<SyncJob[]>([]);
    const [homeDefaults, setHomeDefaults] = useState<
        Record<string, "original" | "new">
    >({});
    const jobsRef = useRef(jobs);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [storageError, setStorageError] = useState(false);
    const [drafts, setDrafts] = useState<Record<string, Personalization>>(
        () => {
            try {
                const saved: unknown = JSON.parse(
                    localStorage.getItem("cytv-personalization-v1") ?? "{}",
                );
                return saved &&
                    typeof saved === "object" &&
                    !Array.isArray(saved)
                    ? Object.fromEntries(
                          Object.entries(saved).map(([key, value]) => [
                              key,
                              readPersonalization(value),
                          ]),
                      )
                    : {};
            } catch {
                return {};
            }
        },
    );
    const draftsRef = useRef(drafts);
    function update(next: SyncJob[]) {
        jobsRef.current = next;
        setJobs(next);
    }
    useEffect(() => {
        if (!canDevelop || mode !== "demo") return;
        const timer = setInterval(() => {
            if (
                jobsRef.current.some(
                    (job) =>
                        job.status === "queued" || job.status === "running",
                )
            )
                update(advanceDemo(jobsRef.current));
        }, 1000);
        return () => clearInterval(timer);
    }, [mode, canDevelop]);
    useEffect(() => {
        if (!jobs.some(isUnfinished)) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        addEventListener("beforeunload", warn);
        return () => removeEventListener("beforeunload", warn);
    }, [jobs]);
    function start(
        targetId: string,
        targetName: string,
        payload: { wallpaperIds: string[] } | { settings: Personalization },
    ): string {
        if (!canDevelop || mode !== "demo")
            return "Real TV syncing is unavailable until its backend adapters and recovery records are implemented.";
        try {
            const kind = "wallpaperIds" in payload ? "wallpapers" : "settings";
            update(
                enqueueDemo(jobsRef.current, {
                    id: crypto.randomUUID(),
                    targetId,
                    targetName,
                    kind,
                    status: "queued",
                    stage: "preparing",
                    completed: 0,
                    total:
                        "wallpaperIds" in payload
                            ? payload.wallpaperIds.length
                            : 1,
                    ...payload,
                }),
            );
            return "";
        } catch (error) {
            return error instanceof Error
                ? error.message
                : "The job could not be queued.";
        }
    }
    function saveDraft(targetId: string, value: Personalization) {
        const next = {
            ...draftsRef.current,
            [mode + ":" + targetId]: readPersonalization(value),
        };
        draftsRef.current = next;
        setDrafts(next);
        try {
            localStorage.setItem(
                "cytv-personalization-v1",
                JSON.stringify(next),
            );
            setStorageError(false);
        } catch {
            setStorageError(true);
        }
    }
    return (
        <Context.Provider
            value={{
                jobs,
                detailsOpen,
                openDetails: () => setDetailsOpen(true),
                closeDetails: () => setDetailsOpen(false),
                startWallpapers: (id, name, ids) =>
                    start(id, name, { wallpaperIds: ids }),
                startSettings: (id, name, settings) =>
                    start(id, name, { settings }),
                fail: (id) => {
                    if (mode === "demo")
                        update(
                            jobsRef.current.map((job) =>
                                job.id === id && job.status === "running"
                                    ? { ...job, status: "failed" }
                                    : job,
                            ),
                        );
                },
                retry: (id) => {
                    if (mode === "demo")
                        update(
                            jobsRef.current.map((job) =>
                                job.id === id && job.status === "failed"
                                    ? {
                                          ...job,
                                          status: "queued",
                                          stage: "preparing",
                                          completed: 0,
                                      }
                                    : job,
                            ),
                        );
                },
                cancel: (id) => {
                    if (mode === "demo")
                        update(cancelDemo(jobsRef.current, id));
                },
                blocked: (id) => unfinishedFor(jobs, id),
                inventory: (id) =>
                    mode !== "demo"
                        ? []
                        : ([...jobs]
                              .reverse()
                              .find(
                                  (job) =>
                                      job.targetId === id &&
                                      job.kind === "wallpapers" &&
                                      job.status === "completed",
                              )?.wallpaperIds ??
                          (id === "setup-draft"
                              ? []
                              : SAMPLE_TV_WALLPAPER_IDS)),
                draft: (id) =>
                    drafts[mode + ":" + id] ?? readPersonalization(null),
                saveDraft,
                storageError,
                homeDefault: (id) => homeDefaults[id] ?? "original",
                setHomeDefault: (id, value) => {
                    if (canDevelop && mode === "demo")
                        setHomeDefaults((previous) => ({
                            ...previous,
                            [id]: value,
                        }));
                },
            }}
        >
            {children}
        </Context.Provider>
    );
}

export function useSync() {
    const state = useContext(Context);
    if (!state)
        throw new Error("The sync provider is missing. Reload the manager.");
    return state;
}
