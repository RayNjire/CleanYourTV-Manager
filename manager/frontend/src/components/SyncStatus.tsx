import { useEffect, useRef, useState } from "react";
import { useSync } from "./SyncContext";
import { Icon } from "./Icons";
import { isUnfinished } from "../sync";
import type { SyncJob } from "../sync";

function describe(job: SyncJob, jobs: SyncJob[]) {
    if (job.status === "failed")
        return "Connection loss simulated — retry or cancel";
    if (job.status === "completed") return "Demo complete — no TV was changed";
    if (job.status === "cancelled") return "Demo cancelled — no TV was changed";
    if (
        job.status === "queued" &&
        !jobs
            .slice(0, jobs.indexOf(job))
            .some(
                (earlier) =>
                    earlier.targetId === job.targetId && isUnfinished(earlier),
            )
    )
        return "Queued - starting shortly";
    if (job.status === "queued")
        return "Queued — waiting for this TV’s earlier job";
    return job.stage === "preparing"
        ? "Preparing"
        : job.stage === "verifying"
          ? "Verifying"
          : job.stage === "applying"
            ? "Applying"
            : `${job.completed} of ${job.total} images — copying`;
}

export function SyncStatus() {
    const sync = useSync();
    const [dismissed, setDismissed] = useState(false);
    useEffect(() => setDismissed(false), [sync.jobs.length]);
    const dialog = useRef<HTMLDialogElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const pending = sync.jobs.filter(isUnfinished);
    const current =
        pending.find((job) => job.status === "failed") ??
        pending.find((job) => job.status === "running") ??
        pending[0] ??
        sync.jobs.at(-1);
    useEffect(() => {
        if (sync.detailsOpen) dialog.current?.showModal();
        else dialog.current?.close();
    }, [sync.detailsOpen]);
    if (!current || (dismissed && !pending.length)) return null;
    return (
        <>
            <aside
                className={
                    "sync-dock" +
                    (current.status === "failed" ? " sync-dock--failed" : "")
                }
                aria-label="Background sync status"
            >
                <button type="button" ref={trigger} onClick={sync.openDetails}>
                    <Icon
                        name={current.status === "failed" ? "info" : "refresh"}
                        size={21}
                    />
                    <span>
                        <strong>
                            {current.targetName} ·{" "}
                            {current.kind === "wallpapers"
                                ? "Wallpapers"
                                : "Settings"}
                        </strong>
                        <span role="status">
                            {describe(current, sync.jobs)}
                        </span>
                    </span>
                    <span className="sync-dock-label">Demo · Details</span>
                </button>
                {current.status === "running" && (
                    <progress
                        aria-label="Demo sync progress"
                        max={Math.max(1, current.total)}
                        value={
                            current.stage === "transferring"
                                ? current.completed
                                : undefined
                        }
                    />
                )}
            </aside>
            <dialog
                ref={dialog}
                className="library-dialog sync-dialog"
                aria-labelledby="sync-title"
                onClose={() => {
                    sync.closeDetails();
                    trigger.current?.focus();
                }}
            >
                <div className="library-dialog-heading">
                    <h2 id="sync-title">Background sync</h2>
                    <button
                        className="library-icon-button"
                        aria-label="Close sync details"
                        autoFocus
                        onClick={sync.closeDetails}
                    >
                        <Icon name="close" />
                    </button>
                </div>
                <p>
                    These are Demo jobs. No TV is contacted. You can move
                    between pages while this simulation runs. Reloading, closing
                    the tab or changing mode discards the queue.
                </p>
                <ol className="sync-job-list">
                    {sync.jobs.map((job) => (
                        <li key={job.id} data-job-status={job.status}>
                            <div>
                                <h3>{job.targetName}</h3>
                                <span>
                                    {job.kind === "wallpapers"
                                        ? `${job.total} wallpapers`
                                        : "Home and screensaver settings"}
                                </span>
                            </div>
                            <p
                                role={
                                    job.status === "failed"
                                        ? "alert"
                                        : undefined
                                }
                            >
                                {describe(job, sync.jobs)}
                            </p>
                            {job.status === "running" && (
                                <progress
                                    aria-label={`Demo ${job.kind} progress for ${job.targetName}`}
                                    max={Math.max(1, job.total)}
                                    value={
                                        job.stage === "transferring"
                                            ? job.completed
                                            : undefined
                                    }
                                />
                            )}
                            <div className="wizard-inline-actions">
                                {job.status === "failed" && (
                                    <button
                                        className="button"
                                        onClick={() => sync.retry(job.id)}
                                    >
                                        Retry demo job
                                    </button>
                                )}
                                {job.status === "running" && (
                                    <button
                                        className="button button-outline"
                                        onClick={() => sync.fail(job.id)}
                                    >
                                        Simulate connection loss
                                    </button>
                                )}
                                {isUnfinished(job) && (
                                    <button
                                        className="button button-link"
                                        onClick={() => sync.cancel(job.id)}
                                    >
                                        Cancel demo job
                                    </button>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
                <p className="diagnostic-note">
                    A failed job holds later jobs for that TV. Cancelling a
                    wallpaper job also cancels its queued settings jobs. Real
                    transfers will require durable progress records and verified
                    recovery before they are enabled.
                </p>
                {!pending.length && (
                    <button
                        className="button button-outline"
                        onClick={() => {
                            sync.closeDetails();
                            setDismissed(true);
                        }}
                    >
                        Dismiss finished activity
                    </button>
                )}
            </dialog>
        </>
    );
}
