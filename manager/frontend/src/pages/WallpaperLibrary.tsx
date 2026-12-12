import { useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
import { useSync } from '../components/SyncContext';
import { isUnfinished } from '../sync';
import { useDevelopment } from "../components/DevelopmentContext";
import { Icon } from "../components/Icons";
import { useWallpaperLibrary } from "../components/WallpaperLibraryContext";
import {
    buildSyncPlan,
    formatWallpaperSize,
    MAX_ACTIVE_WALLPAPERS,
    RECOMMENDED_WALLPAPER_BYTES,
    SAMPLE_WALLPAPERS,
} from "../wallpapers";
import type { Wallpaper } from "../wallpapers";

type Filter = "all" | "on-tv" | "selected" | "trash";
type Modal =
    | { kind: "preview"; wallpaper: Wallpaper }
    | { kind: "plan"; deviceName: string; selectedIds: string[] }
    | { kind: "storage" }
    | { kind: "import" };

export function WallpaperLibrary({
    active,
    openingView,
    deviceId,
    deviceName,
    onOpenDevices,
    embedded = false,
    syncTargetId,
    reviewRef,
    onSynced,
}: {
    active: boolean;
    openingView: "all" | "on-tv";
    deviceId: string | null;
    deviceName?: string;
    onOpenDevices: () => void;
    embedded?: boolean;
    syncTargetId?: string;
    reviewRef?: Ref<{ openReview: () => void }>;
    onSynced?: () => void;
}) {
    const dialogTitle = useId();
    const { mode } = useDevelopment();
    const sync = useSync();
    const targetId = syncTargetId ?? deviceId;
    const tvInventory = targetId ? sync.inventory(targetId) : [];
    const [syncMessage, setSyncMessage] = useState("");
    const syncPending = sync.jobs.some((job) => job.targetId === targetId && job.kind === "wallpapers" && isUnfinished(job));
    const library = useWallpaperLibrary();
    const [dragging, setDragging] = useState(false);
    const {
        wallpapers,
        importing,
        notice,
        importErrors,
        setNotice,
        importFiles,
    } = library;
    const [filter, setFilter] = useState<Filter>("all");
    const [origin, setOrigin] = useState<"all" | "mine" | "bundled">("all");
    const [search, setSearch] = useState("");
    const [visibleCount, setVisibleCount] = useState(12);
    const [modal, setModal] = useState<Modal | null>(null);
    const filesInput = useRef<HTMLInputElement>(null);
    const folderInput = useRef<HTMLInputElement>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const selectedIds = library.selection(deviceId);
    function openSyncReview() {
        if (deviceId && deviceName) {
            setSyncMessage("");
            setModal({ kind: "plan", deviceName, selectedIds: [...selectedIds] });
        }
    }
    useImperativeHandle(reviewRef, () => ({ openReview: openSyncReview }));
    const Heading = embedded ? "h2" : "h1";
    const Container = embedded ? "section" : "main";
    useEffect(() => {
        if (!active) return;
        setFilter(deviceId ? openingView : "all");
        setOrigin("all");
    }, [active, openingView, deviceId]);
    useEffect(() => {
        if (deviceId) library.ensureSelection(deviceId);
    }, [deviceId, library.ensureSelection]);
    useEffect(() => {
        if (modal && !dialog.current?.open) dialog.current?.showModal();
        if (!modal && dialog.current?.open) dialog.current.close();
    }, [modal]);
    function selectWallpaper(id: string) {
        if (deviceId) library.select(deviceId, id);
    }
    function trashWallpaper(item: Wallpaper) {
        library.trash(item);
    }
    function restoreWallpaper(item: Wallpaper) {
        library.restore(item);
    }

    function chooseFolder() {
        if (folderInput.current && "webkitdirectory" in folderInput.current)
            folderInput.current.click();
        else {
            setNotice(
                "Folder selection is unavailable in this browser. Choose image files instead.",
            );
            filesInput.current?.click();
        }
    }

    const activeCount = wallpapers.filter((item) => !item.trashed).length;
    const visible = wallpapers.filter(
        (item) =>
            (filter === "trash" ? item.trashed : !item.trashed) &&
            (filter !== "on-tv" ||
                (!!deviceId && tvInventory.includes(item.id))) &&
            (filter !== "selected" || selectedIds.includes(item.id)) &&
            (origin === "all" ||
                (origin === "mine" ? item.imported : !item.imported)) &&
            `${item.name} ${item.themes?.join(" ") ?? ""}`
                .toLocaleLowerCase()
                .includes(search.toLocaleLowerCase()),
    );
    const nameForId = (id: string) =>
        wallpapers.find((item) => item.id === id)?.name ??
        SAMPLE_WALLPAPERS.find((item) => item.id === id)?.name ??
        id;
    const plan =
        modal?.kind === "plan"
            ? buildSyncPlan(tvInventory, modal.selectedIds)
            : null;

    return (
        <div
            className={
                "wallpaper-library" +
                (embedded ? " wallpaper-library--embedded" : "")
            }
        >
            {!embedded && (
                <aside
                    className="library-sidebar"
                    aria-label="Wallpaper library filters"
                >
                    <h2>Library</h2>
                    <nav className="library-filters" aria-label="Library views">
                        {(
                            [
                                ["all", "My library"],
                                ["on-tv", "On this TV"],
                                ["selected", "Selected for this TV"],
                                ["trash", "Trash"],
                            ] as const
                        ).map(([value, label]) => (
                            <button
                                key={value}
                                disabled={
                                    !deviceId &&
                                    (value === "on-tv" || value === "selected")
                                }
                                className={filter === value ? "active" : ""}
                                aria-current={
                                    filter === value ? "page" : undefined
                                }
                                onClick={() => {
                                    setFilter(value);
                                    setOrigin("all");
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </nav>
                    <section className="library-device">
                        <h2>Selected device</h2>
                        <div className="library-device-name">
                            <Icon name="tv" size={34} />
                            <div>
                                <strong>
                                    {deviceName ?? "No TV selected"}
                                </strong>
                                <span>
                                    {deviceId
                                        ? "Example device · No TV connected"
                                        : "Prepare your library first"}
                                </span>
                            </div>
                        </div>
                        <p>
                            {deviceId
                                ? mode === "demo"
                                    ? "The device views use fictional inventory. Selection changes prepare a proposed collection."
                                    : "TV inventory has not been read. Your choices are a draft only."
                                : "Add images now. Select a device before assigning wallpapers or reviewing a sync plan."}
                        </p>
                        <button
                            type="button"
                            className="button-link"
                            onClick={onOpenDevices}
                        >
                            {deviceId ? "Change device" : "Choose a device"}
                        </button>
                    </section>
                    <div className="library-storage-note">
                        <strong>Imports stay in this tab</strong>
                        <p>
                            Imports stay in this tab. No files are uploaded or
                            copied to managed storage.
                        </p>
                    </div>
                </aside>
            )}

            <Container
                className="library-main"
                aria-label="Wallpaper collection"
            >
                <div className="library-heading">
                    <div>
                        <Heading>
                            {embedded
                                ? "Choose a collection for this TV"
                                : "Wallpaper library"}
                        </Heading>
                        <p>
                            Prepare your local collection, then choose what goes
                            on a selected TV.
                        </p>
                    </div>
                    <div className="library-import-actions">
                        <button
                            className="button button-primary"
                            disabled={importing}
                            onClick={() => setModal({ kind: "import" })}
                        >
                            Add wallpapers
                            <Icon name="plus" />
                        </button>
                    </div>
                </div>
                <p className="library-size-guidance">
                    <strong>
                        Recommended: 300 KB or less per image, in 16:9.
                    </strong>{" "}
                    Larger images can take longer to transfer. Your originals
                    are kept unchanged.
                </p>
                <input
                    ref={filesInput}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    hidden
                    aria-label="Choose wallpaper files"
                    onChange={(event) => {
                        void importFiles(event.currentTarget.files);
                        event.currentTarget.value = "";
                    }}
                />
                <input
                    ref={folderInput}
                    type="file"
                    multiple
                    {...{ webkitdirectory: "" }}
                    hidden
                    aria-label="Choose wallpaper folder"
                    onChange={(event) => {
                        void importFiles(event.currentTarget.files);
                        event.currentTarget.value = "";
                    }}
                />

                <div className="library-toolbar">
                    <label className="library-search">
                        <Icon name="search" />
                        <input
                            type="search"
                            value={search}
                            placeholder="Search wallpapers or themes"
                            aria-label="Search wallpapers"
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <span className="library-selection-count">
                        {deviceId
                            ? `${selectedIds.length} / ${MAX_ACTIVE_WALLPAPERS} active wallpapers selected`
                            : "No TV selected"}
                    </span>
                    {!reviewRef && <button
                        className="button"
                        disabled={!deviceId}
                        onClick={openSyncReview}
                    >
                        Sync wallpapers
                        <Icon name="arrowRight" />
                    </button>}
                    <div className="selection-guidance" role="status">
                        {selectedIds.length >= MAX_ACTIVE_WALLPAPERS
                            ? "100 selected: this is the total active collection limit. Deselect an image before choosing another."
                            : selectedIds.length >= 90
                              ? `${MAX_ACTIVE_WALLPAPERS - selectedIds.length} ${MAX_ACTIVE_WALLPAPERS - selectedIds.length === 1 ? "space" : "spaces"} left in this TV collection.`
                              : "Your library can hold more images. A TV collection can contain at most 100 active wallpapers in total."}
                        {notice && (
                            <span className="selection-notice">{notice}</span>
                        )}
                    </div>
                </div>
                <div
                    className="library-source-filters"
                    aria-label="Wallpaper sources"
                >
                    {(
                        [
                            ["all", "All sources"],
                            ["mine", "Personal imports"],
                            ["bundled", "Bundled themes"],
                        ] as const
                    ).map(([value, label]) => (
                        <button
                            type="button"
                            key={value}
                            aria-pressed={origin === value}
                            onClick={() => setOrigin(value)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <p className="library-import-note">
                    {embedded
                        ? "Choose images for this setup. You can continue without changing the current collection. Selecting an image does not transfer it."
                        : filter === "on-tv"
                          ? mode === "demo"
                              ? "This view shows fictional inventory, updated when a demo wallpaper sync completes."
                              : "No TV inventory has been read. Existing TV wallpapers will appear after a verified inventory import is implemented."
                          : filter === "selected"
                            ? "These are your proposed assignments, not a record of files already transferred."
                            : "Import locally → select a TV and its wallpapers → review the changes. Importing alone never sends images to a TV."}
                </p>
                <div
                    className="library-live-message"
                    role="status"
                    aria-live="polite"
                >
                    {notice}
                </div>
                {importErrors.length > 0 && (
                    <details className="library-import-errors">
                        <summary>
                            {importErrors.length} file
                            {importErrors.length === 1 ? "" : "s"} could not be
                            imported
                        </summary>
                        <ul>
                            {importErrors.map((error, index) => (
                                <li key={index}>{error}</li>
                            ))}
                        </ul>
                    </details>
                )}

                <div
                    className="library-grid"
                    aria-label={
                        filter === "trash" ? "Trashed wallpapers" : "Wallpapers"
                    }
                    aria-busy={importing}
                >
                    {visible
                        .slice(0, embedded ? visibleCount : visible.length)
                        .map((item) => (
                            <article
                                className={`library-item${selectedIds.includes(item.id) && !item.trashed ? " is-selected" : ""}`}
                                key={item.id}
                            >
                                <div className="library-image-wrap">
                                    <button
                                        className="library-image-button"
                                        aria-label={`Preview ${item.name}`}
                                        onClick={() =>
                                            setModal({
                                                kind: "preview",
                                                wallpaper: item,
                                            })
                                        }
                                    >
                                        <img
                                            src={item.src}
                                            alt=""
                                            loading="lazy"
                                        />
                                    </button>
                                    {!item.trashed && deviceId && (
                                        <label className="library-checkbox">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(
                                                    item.id,
                                                )}
                                                aria-label={`Select ${item.name} for ${deviceName}`}
                                                onChange={() =>
                                                    selectWallpaper(item.id)
                                                }
                                            />
                                            <span>
                                                <Icon name="check" size={19} />
                                            </span>
                                        </label>
                                    )}
                                </div>
                                <div className="library-item-caption">
                                    <div>
                                        <h3 title={item.name}>{item.name}</h3>
                                        <p>
                                            {item.trashed
                                                ? "In browser Trash"
                                                : item.imported
                                                  ? "Personal import · This tab only"
                                                  : "Bundled · " +
                                                    (item.themes?.join(" / ") ??
                                                        "Theme wallpaper")}
                                            {!embedded &&
                                            !item.trashed &&
                                            deviceId &&
                                            tvInventory.includes(item.id)
                                                ? " · Example TV copy"
                                                : ""}
                                        </p>
                                        {item.size >
                                            RECOMMENDED_WALLPAPER_BYTES && (
                                            <small className="wallpaper-size-warning">
                                                {formatWallpaperSize(item.size)}{" "}
                                                · Above 300 KB recommendation
                                            </small>
                                        )}
                                    </div>
                                    {!embedded && !item.trashed && (
                                        <button
                                            className="library-icon-button library-trash-action"
                                            aria-label={`Move ${item.name} to Trash`}
                                            title="Move to Trash"
                                            onClick={() => trashWallpaper(item)}
                                        >
                                            <Icon name="trash" size={18} />
                                        </button>
                                    )}
                                </div>
                                {item.trashed && (
                                    <div className="library-trash-controls">
                                        <button
                                            className="button-link"
                                            onClick={() =>
                                                restoreWallpaper(item)
                                            }
                                        >
                                            <Icon name="restore" size={16} />
                                            Restore
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))}
                </div>
                {embedded && visible.length > visibleCount && (
                    <button
                        type="button"
                        className="button"
                        onClick={() => setVisibleCount((count) => count + 12)}
                    >
                        Show more wallpapers
                    </button>
                )}
                {visible.length === 0 && (
                    <div className="library-empty">
                        <Icon
                            name={filter === "trash" ? "trash" : "image"}
                            size={34}
                        />
                        <h2>
                            {search
                                ? "No matching wallpapers"
                                : filter === "trash"
                                  ? "Trash is empty"
                                  : filter === "selected"
                                    ? "No wallpapers selected"
                                    : "Your library is empty"}
                        </h2>
                        <p>
                            {search
                                ? "Try another filename or clear your search."
                                : filter === "trash"
                                  ? "Wallpapers you move to Trash appear here."
                                  : "Add images or select wallpapers from All wallpapers."}
                        </p>
                    </div>
                )}
                <footer className="library-footer">
                    <div className="library-footer-info">
                    <span>
                        {filter === "trash"
                            ? wallpapers.filter((item) => item.trashed).length
                            : activeCount}{" "}
                        wallpaper
                        {(filter === "trash"
                            ? wallpapers.filter((item) => item.trashed).length
                            : activeCount) === 1
                            ? ""
                            : "s"}{" "}
                        {filter === "trash" ? "in Trash" : "in this collection"}
                    </span>
                    <button
                        className="button-link"
                        onClick={() => setModal({ kind: "storage" })}
                    >
                        How storage works
                    </button>
                    </div>
                    {!reviewRef && <button className="button button-primary" disabled={!deviceId} onClick={openSyncReview}>Sync wallpapers<Icon name="arrowRight" size={18}/></button>}
                </footer>
            </Container>

            <dialog
                ref={dialog}
                className={`library-dialog${modal?.kind === "preview" ? " library-preview-dialog" : ""}`}
                    aria-labelledby={dialogTitle}
                onClose={() => setModal(null)}
                onClick={(event) => {
                    if (event.target === event.currentTarget)
                        dialog.current?.close();
                }}
            >
                <div className="library-dialog-heading">
                    <h2 id={dialogTitle}>
                        {modal?.kind === "preview"
                            ? modal.wallpaper.name
                            : modal?.kind === "plan"
                              ? "Review wallpaper changes"
                              : modal?.kind === "import"
                                ? "Add wallpapers to your library"
                                : "How storage works"}
                    </h2>
                    <button
                        className="library-icon-button"
                        aria-label="Close dialog"
                        autoFocus
                        onClick={() => dialog.current?.close()}
                    >
                        <Icon name="close" />
                    </button>
                </div>
                {modal?.kind === "import" && (
                    <div className="wallpaper-import-dialog">
                        <p>
                            <strong>
                                Recommended: 300 KB or less per image,
                                preferably 16:9.
                            </strong>{" "}
                            Large images can take longer to transfer and decode
                            on the TV. Originals are never resized or
                            overwritten.
                        </p>
                        <div
                            className={
                                "wallpaper-dropzone" +
                                (dragging ? " is-dragging" : "")
                            }
                            onDragOver={(event) => {
                                event.preventDefault();
                                setDragging(true);
                            }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={(event) => {
                                event.preventDefault();
                                setDragging(false);
                                void importFiles(event.dataTransfer.files);
                            }}
                        >
                            <Icon name="image" size={36} />
                            <p>Drop image files here</p>
                            <div className="wizard-inline-actions">
                                <button
                                    className="button button-primary"
                                    disabled={importing}
                                    onClick={() => filesInput.current?.click()}
                                >
                                    Browse images
                                </button>
                                <button
                                    className="button"
                                    disabled={importing}
                                    onClick={chooseFolder}
                                >
                                    <Icon name="folder" />
                                    Import folder
                                </button>
                            </div>
                            <p>
                                For a folder, use Import folder. Dropping a
                                folder is not supported.
                            </p>
                        </div>
                        <p role="status">
                            {importing
                                ? "Reading images one at a time..."
                                : notice}
                        </p>
                        {importErrors.length > 0 && (
                            <ul className="inline-error">
                                {importErrors.map((error, index) => (
                                    <li key={index}>{error}</li>
                                ))}
                            </ul>
                        )}
                        <p>
                            Importing prepares this private tab library; it does
                            not send anything to a TV. After importing, select a
                            few images and review the wallpaper changes. You can store
                            more than 100 here, but only 100 can be active on
                            one TV.
                        </p>
                        <p>
                            Keep your original files: imports are lost when this
                            tab reloads or closes. Managed disk storage is not
                            implemented yet.
                        </p>
                        <button
                            className="button button-primary"
                            disabled={importing}
                            onClick={() => setModal(null)}
                        >
                            Done
                        </button>
                    </div>
                )}
                {modal?.kind === "preview" && (
                    <>
                        <img
                            className="library-large-image"
                            src={modal.wallpaper.src}
                            alt={`Enlarged preview of ${modal.wallpaper.name}`}
                        />
                        <p className="muted library-preview-details">
                            {modal.wallpaper.width} × {modal.wallpaper.height} ·{" "}
                            {formatWallpaperSize(modal.wallpaper.size)} ·{" "}
                            {modal.wallpaper.imported
                                ? "Personal import in this tab"
                                : modal.wallpaper.themes?.join(" / ")}
                        </p>
                        {modal.wallpaper.size > RECOMMENDED_WALLPAPER_BYTES && (
                            <p className="wallpaper-size-warning">
                                Above the recommended 300 KB. Consider a smaller
                                copy for the TV; this preview keeps your image
                                unchanged.
                            </p>
                        )}
                        {modal.wallpaper.credits && (
                            <a
                                className="wallpaper-credit-link"
                                href={modal.wallpaper.credits}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Image source, creator and license{" "}
                                <Icon name="external" size={15} />
                            </a>
                        )}
                    </>
                )}
                {modal?.kind === "plan" && plan && (
                    <>
                        <p className="library-plan-device">
                            <Icon name="tv" />
                            {modal.deviceName}
                            <span className="status">
                                {mode === "demo"
                                    ? "Demo device"
                                    : "Unverified inventory"}
                            </span>
                        </p>
                        <div className="help-strip">
                            <Icon name="info" />
                            <p>
                                {mode === "demo"
                                    ? "This plan compares your selection with this TV’s demo inventory."
                                    : "Your TV inventory is unavailable. Additions shown here are proposed selections only; removals cannot be established."}{" "}
                                No TV is connected and nothing will be sent.
                            </p>
                        </div>
                        <div className="library-plan-columns">
                            {(
                                [
                                    ["Add to TV", plan.additions],
                                    ["Remove from TV", plan.removals],
                                ] as const
                            ).map(([title, ids]) => (
                                <section key={title}>
                                    <h3>
                                        {title}{" "}
                                        <span>
                                            {mode !== "demo" &&
                                            title === "Remove from TV"
                                                ? "Not known"
                                                : ids.length}
                                        </span>
                                    </h3>
                                    {ids.length ? (
                                        <ul>
                                            {ids.map((id) => (
                                                <li key={id}>
                                                    {nameForId(id)}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="muted">None</p>
                                    )}
                                </section>
                            ))}
                        </div>
                        <p className="muted">
                            {mode === "demo"
                                ? plan.unchanged.length + " unchanged"
                                : "Existing files have not been verified"}{" "}
                            · {modal.selectedIds.length} of{" "}
                            {MAX_ACTIVE_WALLPAPERS} selected for this device
                        </p>
                        <p>
                            Start with two or three images when real sync is
                            available, confirm they appear on the TV, then add
                            more. The 100-image limit applies to the whole
                            active collection, not each transfer.
                        </p>
                        <button className="button button-primary" disabled={mode !== "demo" || !targetId || syncPending} onClick={() => {
                            if (!targetId) return;
                            if (!plan.additions.length && !plan.removals.length) {
                                setModal(null);
                                onSynced?.();
                                return;
                            }
                            const error = sync.startWallpapers(targetId, modal.deviceName, modal.selectedIds);
                            setSyncMessage(error);
                            if (!error) { library.replaceSelection(targetId, modal.selectedIds); setModal(null); setNotice("Wallpaper sync requested in Demo. Background sync shows its current status."); onSynced?.(); }
                        }}>{mode === "demo" ? syncPending ? "Wallpaper sync already pending" : !plan.additions.length && !plan.removals.length ? onSynced ? "Continue to personalization" : "No wallpaper changes to sync" : onSynced ? "Start demo sync & continue" : "Start demo wallpaper sync" : "Sync to TV - unavailable"}</button>
                        {syncPending && <p className="diagnostic-note">A wallpaper job for this TV is already queued, running or needs attention. Open Background sync to review it. New selections have not been added to that job.</p>}
                        {syncPending && onSynced && <button className="button" onClick={() => { setModal(null); onSynced(); }}>Continue with the existing sync job</button>}
                        {syncMessage && <p role="alert">{syncMessage}</p>}
                        <p>
                            Real transfers remain unavailable. Demo progress continues across pages in this tab and never copies or removes TV files.
                        </p>
                        <div className="library-dialog-footer">
                            <button
                                className="button"
                                onClick={() => dialog.current?.close()}
                            >
                                Back to selection
                            </button>
                        </div>
                    </>
                )}
                {modal?.kind === "storage" && (
                    <div className="library-storage-content">
                        <p>
                            My library contains public bundled themes and images
                            you import into this tab. You can prepare it before
                            setting up a TV. Personal imports are not added to
                            the public sample collection or uploaded anywhere.
                        </p>
                        <p>
                            Imported image bytes and device collections stay in
                            this browser tab’s memory. Navigating between these
                            pages keeps them; reloading or closing the tab
                            clears them. The new-TV wizard saves its draft
                            choices and available bundled-image selections
                            separately, but imported files must be added again
                            after a reload. Managed image storage is not
                            implemented yet.
                        </p>
                        <p>
                            On this TV will show the selected TV’s actual
                            inventory after its TV inspection adapter is
                            implemented and its identity checks pass. Demo mode
                            starts with example files and updates after a demo sync; Real mode does
                            not invent an inventory. Selected for this TV is a
                            proposed collection, not proof of a transfer.
                        </p>
                        <p>
                            Trash removes a wallpaper from proposed selections
                            and keeps its image available for Restore. It never
                            deletes your original files or changes TV contents.
                        </p>
                        <p>
                            The intended saved library will live in your
                            computer account’s data folder, outside the public
                            app assets and Git checkout. People sharing that
                            computer account can access its files. There is no
                            shared online gallery.
                        </p>
                        <p>
                            Choose up to 100 images per device, then review the
                            exact additions and removals. This build never
                            executes the plan.
                        </p>
                        <button
                            className="button"
                            onClick={() => dialog.current?.close()}
                        >
                            Got it
                        </button>
                    </div>
                )}
            </dialog>
        </div>
    );
}
