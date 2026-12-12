import type { Personalization } from "./personalization";

export type SyncJob = {
    id: string;
    targetId: string;
    targetName: string;
    kind: "wallpapers" | "settings";
    status: "queued" | "running" | "failed" | "completed" | "cancelled";
    stage: "preparing" | "transferring" | "applying" | "verifying";
    completed: number;
    total: number;
    wallpaperIds?: string[];
    settings?: Personalization;
};
export const isUnfinished = (job: SyncJob) =>
    ["queued", "running", "failed"].includes(job.status);
export const unfinishedFor = (jobs: SyncJob[], targetId: string) =>
    jobs.some((job) => job.targetId === targetId && isUnfinished(job));

export function enqueueDemo(jobs: SyncJob[], job: SyncJob): SyncJob[] {
    if (
        !job.targetId ||
        !job.targetName ||
        (job.kind === "wallpapers" &&
            (!job.wallpaperIds || job.wallpaperIds.length > 100)) ||
        (job.kind === "settings" && !job.settings)
    )
        throw new Error("The sync proposal is incomplete. Review it again.");
    if (
        jobs.some(
            (item) =>
                item.targetId === job.targetId &&
                item.kind === job.kind &&
                isUnfinished(item),
        )
    )
        throw new Error(
            "This TV already has a pending job of this kind. Finish, retry or cancel it first.",
        );
    // Capture the reviewed proposal so later edits cannot change an active job.
    return [
        ...jobs,
        {
            ...job,
            wallpaperIds: job.wallpaperIds ? [...job.wallpaperIds] : undefined,
            settings: job.settings ? { ...job.settings } : undefined,
        },
    ];
}

export function advanceDemo(jobs: SyncJob[]): SyncJob[] {
    const seen = new Set<string>();
    return jobs.map((job) => {
        if (!isUnfinished(job) || seen.has(job.targetId)) return job;
        seen.add(job.targetId);
        if (job.status === "failed") return job;
        if (job.status === "queued")
            return { ...job, status: "running", stage: "preparing" };
        if (job.stage === "preparing")
            return {
                ...job,
                stage:
                    job.kind === "wallpapers" && job.total
                        ? "transferring"
                        : "applying",
            };
        if (job.stage === "transferring") {
            const completed = Math.min(
                job.total,
                job.completed + Math.max(1, Math.ceil(job.total / 8)),
            );
            return {
                ...job,
                completed,
                stage: completed === job.total ? "verifying" : "transferring",
            };
        }
        if (job.stage === "applying")
            return { ...job, completed: job.total, stage: "verifying" };
        return { ...job, status: "completed", completed: job.total };
    });
}

export function cancelDemo(jobs: SyncJob[], id: string): SyncJob[] {
    const cancelled = jobs.find((job) => job.id === id && isUnfinished(job));
    if (!cancelled) return jobs;
    return jobs.map((job) =>
        job.id === id ||
        (cancelled.kind === "wallpapers" &&
            cancelled.targetId === job.targetId &&
            job.kind === "settings" &&
            job.status === "queued")
            ? { ...job, status: "cancelled" }
            : job,
    );
}
