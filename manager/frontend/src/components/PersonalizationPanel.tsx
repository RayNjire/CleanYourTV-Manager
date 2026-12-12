import { useEffect, useId, useRef, useState } from "react";
import { useSync } from "./SyncContext";
import { useDevelopment } from "./DevelopmentContext";
import { useWallpaperLibrary } from "./WallpaperLibraryContext";
import { Icon } from "./Icons";
import { AIHelp } from "./AIHelp";
import { buildSetupHelpPrompt } from "../diagnostics";
import type { Personalization } from "../personalization";
import { isUnfinished } from "../sync";

export function PersonalizationPanel({
    targetId,
    targetName,
    selectionTargetId = targetId,
}: {
    targetId: string;
    targetName: string;
    selectionTargetId?: string;
}) {
    const reviewTitle = useId();
    const sync = useSync();
    const { mode } = useDevelopment();
    const library = useWallpaperLibrary();
    const settings = sync.draft(targetId);
    const [view, setView] = useState<"home" | "screensaver">("home");
    const [previewId, setPreviewId] = useState("");
    const [review, setReview] = useState<Personalization | null>(null);
    const [message, setMessage] = useState("");
    const dialog = useRef<HTMLDialogElement>(null);
    const viewHeading = useRef<HTMLDivElement>(null);
    function changeView(next: "home" | "screensaver") {
        setView(next);
        requestAnimationFrame(() => {
            viewHeading.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
            viewHeading.current?.focus({ preventScroll: true });
        });
    }
    const imageIds = library.selection(selectionTargetId);
    const images = library.wallpapers.filter(
        (item) => !item.trashed && imageIds.includes(item.id),
    );
    const previewImages = images.length
        ? images
        : library.wallpapers.filter((item) => !item.trashed).slice(0, 6);
    const image =
        previewImages.find((item) => item.id === previewId) ?? previewImages[0];
    const pendingJob = sync.jobs.find(
        (job) =>
            job.targetId === targetId &&
            job.kind === "settings" &&
            isUnfinished(job),
    );
    const busy = !!pendingJob;
    const last = [...sync.jobs]
        .reverse()
        .find(
            (job) =>
                job.targetId === targetId &&
                job.kind === "settings" &&
                job.status === "completed",
        );
    const matches =
        !!last && JSON.stringify(last.settings) === JSON.stringify(settings);
    const time = new Date().toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        ...(settings.clock_format === "system"
            ? {}
            : { hour12: settings.clock_format === "12" }),
    });
    function edit<K extends keyof Personalization>(
        key: K,
        value: Personalization[K],
    ) {
        sync.saveDraft(targetId, { ...settings, [key]: value });
        setMessage("");
    }
    useEffect(() => {
        if (review) dialog.current?.showModal();
        else dialog.current?.close();
    }, [review]);
    function range(
        key: "wallpaper_dim" | "dock_opacity" | "clock_wallpaper_dim",
        label: string,
        min = 0,
        disabled = false,
    ) {
        return (
            <label className="personalization-field">
                <span>
                    {label}
                    <output>{settings[key]}%</output>
                </span>
                <input
                    type="range"
                    aria-label={label}
                    min={min}
                    max={key === "dock_opacity" ? 100 : 90}
                    value={settings[key]}
                    disabled={disabled}
                    onChange={(event) => edit(key, +event.target.value)}
                />
            </label>
        );
    }
    function toggle(
        key:
            | "wallpaper"
            | "dock_band"
            | "show_greeting"
            | "animations"
            | "advanced_effects"
            | "reduced_motion"
            | "ambient_glow"
            | "clock_wallpaper"
            | "clock_glow"
            | "back_opens_clock",
        label: string,
        hint?: string,
    ) {
        return (
            <div className="personalization-toggle">
                <label>
                    <input
                        type="checkbox"
                        checked={settings[key]}
                        onChange={(event) => edit(key, event.target.checked)}
                    />
                    {label}
                </label>
                {hint && <p>{hint}</p>}
            </div>
        );
    }
    const homeSummary = (value: Personalization) => [
        [
            "Home background",
            value.wallpaper ? "Show wallpaper" : "Plain background",
        ],
        ["Wallpaper darkening", `${value.wallpaper_dim}%`],
        [
            "Rotation",
            value.wallpaper_rotation_minutes
                ? `Every ${value.wallpaper_rotation_minutes} minutes · ${value.wallpaper_order}`
                : "One image; rotation off",
        ],
        [
            "Dock",
            value.dock_band
                ? `${value.dock_opacity}% opacity`
                : "No background band",
        ],
        [
            "Layout",
            `${value.columns} apps per row; ${value.rows_below_dock} rows below dock`,
        ],
        [
            "Greeting",
            value.show_greeting
                ? value.greeting_name || "Time-of-day greeting"
                : "Hidden",
        ],
        [
            "Clock format (both views)",
            value.clock_format === "system"
                ? "Follow the TV"
                : value.clock_format + "-hour",
        ],
        [
            "Motion",
            `Animations ${value.animations ? "on" : "off"}; advanced effects ${value.advanced_effects ? "on" : "off"}; reduced motion ${value.reduced_motion ? "on" : "off"}`,
        ],
        ["Ambient glow", value.ambient_glow ? "On" : "Off"],
    ];
    const saverSummary = (value: Personalization) => [
        [
            "Starts while Home is idle",
            value.home_idle_clock_minutes
                ? `After ${value.home_idle_clock_minutes} minutes`
                : "Automatic start off",
        ],
        [
            "Background",
            value.clock_wallpaper ? "Home wallpaper" : "Plain clock background",
        ],
        [
            "Home background",
            value.wallpaper ? "Show wallpaper" : "Plain background",
        ],
        [
            "Wallpaper darkening",
            value.clock_wallpaper
                ? `${value.clock_wallpaper_dim}%`
                : "Not used",
        ],
        [
            "Clock glow",
            value.clock_glow ? "On when no wallpaper is shown" : "Off",
        ],
        ["Back on Home opens clock", value.back_opens_clock ? "On" : "Off"],
    ];
    return (
        <section
            className="personalization-panel"
            aria-label="TV personalization"
        >
            <div
                ref={viewHeading}
                tabIndex={-1}
                className="personalization-tabs"
                role="group"
                aria-label="Preview and settings view"
            >
                <button
                    className={view === "home" ? "is-active" : ""}
                    aria-pressed={view === "home"}
                    onClick={() => setView("home")}
                >
                    <Icon name="tv" size={18} />
                    Home screen
                </button>
                <button
                    className={view === "screensaver" ? "is-active" : ""}
                    aria-pressed={view === "screensaver"}
                    onClick={() => setView("screensaver")}
                >
                    <Icon name="moon" size={18} />
                    Screensaver
                </button>
            </div>
            <div className="personalization-layout">
                <div className="personalization-preview-column">
                    <div
                        className={`tv-preview tv-preview--${view}`}
                        role="img"
                        aria-label={`${view === "home" ? "Home screen" : "Screensaver"} sample using ${image?.name ?? "a plain background"}`}
                    >
                        {image &&
                            (view === "home"
                                ? settings.wallpaper
                                : settings.clock_wallpaper) && (
                                <img
                                    src={image.src}
                                    alt=""
                                    className="tv-preview-image"
                                />
                            )}
                        <div
                            className="tv-preview-shade"
                            style={{
                                background: `rgb(0 0 0 / ${(view === "home" ? (settings.wallpaper ? settings.wallpaper_dim : 0) : settings.clock_wallpaper ? settings.clock_wallpaper_dim : 0) / 100})`,
                            }}
                        />
                        {view === "home" ? (
                            <>
                                <div className="tv-preview-header">
                                    <span>Home</span>
                                    <Icon name="cog" size={17} />
                                </div>
                                <div className="tv-preview-clock">
                                    {settings.show_greeting && (
                                        <small>
                                            Good evening
                                            {settings.greeting_name
                                                ? ", " + settings.greeting_name
                                                : ""}
                                        </small>
                                    )}
                                    <strong>{time}</strong>
                                </div>
                                <div
                                    className={
                                        "tv-preview-apps" +
                                        (settings.ambient_glow
                                            ? " has-glow"
                                            : "")
                                    }
                                    style={{
                                        gridTemplateColumns: `repeat(${settings.columns}, minmax(0, 1fr))`,
                                        background: settings.dock_band
                                            ? `rgb(13 20 23 / ${settings.dock_opacity / 100})`
                                            : "transparent",
                                    }}
                                >
                                    {Array.from(
                                        {
                                            length: Math.min(
                                                24,
                                                settings.columns *
                                                    (1 +
                                                        settings.rows_below_dock),
                                            ),
                                        },
                                        (_, index) => (
                                            <span key={index}>
                                                <Icon
                                                    name={
                                                        (
                                                            [
                                                                "tv",
                                                                "play",
                                                                "image",
                                                                "computer",
                                                            ] as const
                                                        )[index % 4]
                                                    }
                                                    size={23}
                                                />
                                                <small>
                                                    {
                                                        [
                                                            "TV",
                                                            "Video",
                                                            "Photos",
                                                            "Apps",
                                                        ][index % 4]
                                                    }
                                                </small>
                                            </span>
                                        ),
                                    )}
                                </div>
                            </>
                        ) : (
                            <div
                                className={
                                    "tv-preview-saver-clock" +
                                    (!settings.clock_wallpaper &&
                                    settings.clock_glow
                                        ? " has-glow"
                                        : "")
                                }
                            >
                                <strong>{time}</strong>
                                <span>
                                    {new Date().toLocaleDateString(undefined, {
                                        weekday: "long",
                                        month: "long",
                                        day: "numeric",
                                    })}
                                </span>
                            </div>
                        )}
                    </div>
                    <p className="preview-caption">
                        Sample only · Your TV’s exact layout may differ.
                    </p>
                    <label className="personalization-image-picker">
                        Preview image
                        <select
                            aria-label="Preview image"
                            value={image?.id ?? ""}
                            onChange={(event) =>
                                setPreviewId(event.target.value)
                            }
                        >
                            {previewImages.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div
                        className="personalization-thumbnails"
                        aria-label="Preview backgrounds"
                    >
                        {previewImages.map((item) => (
                            <button
                                key={item.id}
                                className={
                                    image?.id === item.id ? "is-selected" : ""
                                }
                                aria-label={`Use ${item.name} in sample`}
                                aria-pressed={image?.id === item.id}
                                onClick={() => setPreviewId(item.id)}
                            >
                                <img src={item.src} alt="" loading="lazy" />
                            </button>
                        ))}
                    </div>
                    <p className="diagnostic-note">
                        {images.length
                            ? "These are your selected wallpapers."
                            : "No collection selected; these are sample library images."}{" "}
                        Changing the sample background does not change your
                        collection or choose a permanent TV wallpaper.
                    </p>
                </div>
                <div className="personalization-controls">
                    <h2>
                        {view === "home"
                            ? "Home screen appearance"
                            : "Clock screensaver"}
                    </h2>
                    <p>
                        {view === "home"
                            ? "Keep the artwork visible while making the clock and app row easy to read."
                            : "These controls affect the launcher’s clock screen. Its idle timer starts only from Home, never over an app or programme. Standby and the TV’s system screensaver are separate."}
                    </p>
                    {view === "home" ? (
                        <>
                            {toggle("wallpaper", "Show the Home wallpaper")}
                            {range(
                                "wallpaper_dim",
                                "Wallpaper darkening",
                                0,
                                !settings.wallpaper,
                            )}
                            <p className="field-hint">
                                0% keeps the image unchanged; higher values add
                                a darker overlay.
                            </p>
                            {range(
                                "dock_opacity",
                                "Dock opacity",
                                30,
                                !settings.dock_band,
                            )}
                            <p className="field-hint">
                                100% is solid. Lower values let the wallpaper
                                show through the dock background.
                            </p>
                            <label className="personalization-field">
                                Change wallpaper every (minutes)
                                <input
                                    type="number"
                                    min={0}
                                    max={1440}
                                    step={1}
                                    value={settings.wallpaper_rotation_minutes}
                                    onChange={(event) =>
                                        edit(
                                            "wallpaper_rotation_minutes",
                                            +event.target.value,
                                        )
                                    }
                                />
                                <small>
                                    0 turns rotation off. This uses the selected
                                    TV collection, not the sample picker.
                                </small>
                            </label>
                            <label className="personalization-field">
                                Wallpaper order
                                <select
                                    value={settings.wallpaper_order}
                                    onChange={(event) =>
                                        edit(
                                            "wallpaper_order",
                                            event.target
                                                .value as Personalization["wallpaper_order"],
                                        )
                                    }
                                >
                                    <option value="shuffle">Shuffle</option>
                                    <option value="sequential">
                                        Filename order
                                    </option>
                                </select>
                            </label>
                            <details className="personalization-advanced">
                                <summary>Layout, clock and effects</summary>
                                {toggle(
                                    "dock_band",
                                    "Show the dock background",
                                )}
                                <label className="personalization-field">
                                    Apps per row
                                    <select
                                        value={settings.columns}
                                        onChange={(event) =>
                                            edit("columns", +event.target.value)
                                        }
                                    >
                                        {Array.from(
                                            { length: 8 },
                                            (_, index) => (
                                                <option key={index + 1}>
                                                    {index + 1}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </label>
                                <label className="personalization-field">
                                    Rows below the dock
                                    <select
                                        value={settings.rows_below_dock}
                                        onChange={(event) =>
                                            edit(
                                                "rows_below_dock",
                                                +event.target.value,
                                            )
                                        }
                                    >
                                        {[0, 1, 2, 3].map((value) => (
                                            <option key={value}>{value}</option>
                                        ))}
                                    </select>
                                </label>
                                {toggle("show_greeting", "Show the greeting")}
                                <label className="personalization-field">
                                    Name in greeting (optional)
                                    <input
                                        value={settings.greeting_name}
                                        maxLength={80}
                                        onChange={(event) =>
                                            edit(
                                                "greeting_name",
                                                event.target.value,
                                            )
                                        }
                                    />
                                </label>
                                {toggle(
                                    "animations",
                                    "Enable launcher animations",
                                )}
                                {toggle(
                                    "advanced_effects",
                                    "Use advanced effects",
                                    "Some TVs may need more graphics memory for these effects.",
                                )}
                                {toggle("reduced_motion", "Use reduced motion")}
                                {toggle(
                                    "ambient_glow",
                                    "Show ambient glow behind the dock",
                                )}
                            </details>
                        </>
                    ) : (
                        <>
                            <label className="personalization-field">
                                Open the clock after Home is idle (minutes)
                                <input
                                    type="number"
                                    min={0}
                                    max={1440}
                                    step={1}
                                    value={settings.home_idle_clock_minutes}
                                    onChange={(event) =>
                                        edit(
                                            "home_idle_clock_minutes",
                                            +event.target.value,
                                        )
                                    }
                                />
                                <small>
                                    0 turns automatic opening off. This does not
                                    change Android’s system screensaver timer or
                                    switch the TV off.
                                </small>
                            </label>
                            {toggle(
                                "clock_wallpaper",
                                "Show the Home wallpaper behind the clock",
                            )}
                            {range(
                                "clock_wallpaper_dim",
                                "Screensaver wallpaper darkening",
                                0,
                                !settings.clock_wallpaper,
                            )}
                            <details className="personalization-advanced">
                                <summary>
                                    Clock background and remote shortcut
                                </summary>
                                {toggle(
                                    "clock_glow",
                                    "Show the clock’s coloured glow",
                                    "Used on the plain background, not over a wallpaper.",
                                )}
                                {toggle(
                                    "back_opens_clock",
                                    "Press Back on the Home screen to open the clock screensaver",
                                    "When enabled, pressing Back while viewing the launcher’s Home screen opens its clock display. Press a remote button to close the clock and return to Home. This setting does not change how Back works inside other apps.",
                                )}
                            </details>
                            <details className="personalization-advanced">
                                <summary>Android system screensaver</summary>
                                <p>
                                    The TV may offer the launcher’s Clock
                                    screensaver and other installed screensavers
                                    in its own Settings. Available choices and
                                    the system idle timer depend on the TV. This
                                    manager has not inspected or changed them.
                                </p>
                            </details>
                        </>
                    )}
                    <label className="personalization-field">
                        Clock format — Home and screensaver
                        <select
                            value={settings.clock_format}
                            onChange={(event) =>
                                edit(
                                    "clock_format",
                                    event.target
                                        .value as Personalization["clock_format"],
                                )
                            }
                        >
                            <option value="system">Follow the TV</option>
                            <option value="12">12-hour</option>
                            <option value="24">24-hour</option>
                        </select>
                    </label>
                    <div className="personalization-next">
                        <p>
                            {view === "home"
                                ? "The screensaver has separate settings. You can adjust those next; your Home settings will be kept."
                                : "Home and screensaver settings are reviewed together before syncing."}
                        </p>
                        <button
                            className="button"
                            onClick={() =>
                                changeView(
                                    view === "home" ? "screensaver" : "home",
                                )
                            }
                        >
                            {view === "home"
                                ? "Next: Screensaver settings"
                                : "Back to Home settings"}
                            <Icon name="arrow-right" size={17} />
                        </button>
                    </div>
                    <div className="personalization-sync">
                        <button
                            className="button button-primary"
                            onClick={() => setReview({ ...settings })}
                        >
                            Review and sync settings
                            <Icon name="arrow-right" size={17} />
                        </button>
                        <p role="status">
                            {message ||
                                (pendingJob?.status === "failed"
                                    ? "The settings job needs attention. Open Background sync to retry or cancel it."
                                    : busy
                                      ? "Settings are queued or running. You can keep editing; further edits stay in your draft until you sync again."
                                      : matches
                                        ? "These settings completed the Demo sync. No TV was changed."
                                        : "Your edits are a local draft. Nothing is applied automatically.")}
                        </p>
                        {sync.storageError && (
                            <p className="status-warning">
                                This browser could not save the settings draft.
                                Keep this tab open.
                            </p>
                        )}
                    </div>
                </div>
            </div>
            <AIHelp
                prompt={buildSetupHelpPrompt("appearance", {
                    "Preview view": view,
                    "Home settings": homeSummary(settings)
                        .filter(([label]) => label !== "Greeting")
                        .map((row) => row.join(": "))
                        .join("\n"),
                    "Screensaver settings": saverSummary(settings)
                        .map((row) => row.join(": "))
                        .join("\n"),
                    "Sync status":
                        sync.jobs
                            .filter((job) => job.targetId === targetId)
                            .map(
                                (job) =>
                                    `${job.kind}: ${job.status}, ${job.stage}, ${job.completed}/${job.total}`,
                            )
                            .join("\n") || "Draft only",
                    "Current issue":
                        message ||
                        (pendingJob?.status === "failed"
                            ? "Settings sync failed in Demo. Retry or cancel in Background sync."
                            : "No settings error reported."),
                    Mode: mode,
                })}
            />
            <dialog
                ref={dialog}
                className="library-dialog settings-review-dialog"
                aria-labelledby={reviewTitle}
                onClose={() => setReview(null)}
            >
                <div className="library-dialog-heading">
                    <h2 id={reviewTitle}>Review proposed settings</h2>
                    <button
                        className="library-icon-button"
                        aria-label="Close settings review"
                        autoFocus
                        onClick={() => setReview(null)}
                    >
                        <Icon name="close" />
                    </button>
                </div>
                {review && (
                    <>
                        <p>
                            {targetName} · These are draft values; the current
                            TV settings have not been read.
                        </p>
                        {(
                            [
                                ["Home screen", homeSummary(review)],
                                ["Screensaver", saverSummary(review)],
                            ] as [string, string[][]][]
                        ).map(([title, rows]) => (
                            <section
                                className="settings-review-group"
                                key={title}
                            >
                                <h3>{title}</h3>
                                <dl>
                                    {rows.map(([label, value]) => (
                                        <div key={label}>
                                            <dt>{label}</dt>
                                            <dd>{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                        ))}
                        <p>
                            Settings are queued behind any earlier job for this
                            TV. Changing settings must preserve unrelated TV
                            settings and wallpaper files; the real adapter is
                            not implemented yet.
                        </p>
                        <button
                            className="button button-primary"
                            disabled={mode !== "demo" || busy}
                            onClick={() => {
                                const error = sync.startSettings(
                                    targetId,
                                    targetName,
                                    review,
                                );
                                setMessage(error);
                                if (!error) setReview(null);
                            }}
                        >
                            {mode === "demo"
                                ? busy
                                    ? "Settings job already pending"
                                    : "Queue demo settings sync"
                                : "Sync settings to TV — unavailable"}
                        </button>
                        {mode !== "demo" && (
                            <p className="diagnostic-note">
                                Real TV sync requires the settings adapter,
                                verified compatibility and recovery records.
                            </p>
                        )}
                    </>
                )}
            </dialog>
        </section>
    );
}
