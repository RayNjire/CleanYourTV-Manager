import { useEffect, useId, useRef, useState } from "react";
import { readThemePreference, resolveTheme } from "../theme";
import type { ThemePreference } from "../theme";
import { Icon } from "./Icons";
import { useDevelopment } from "./DevelopmentContext";

const options = [
    { value: "light", label: "Light", icon: "sun" },
    { value: "dark", label: "Dark", icon: "moon" },
    { value: "system", label: "System", icon: "computer" },
] as const;

export function ThemeControl({
    onAcknowledgements,
}: {
    onAcknowledgements: () => void;
}) {
    const { mode, setMode, canDevelop } = useDevelopment();
    const [preference, setPreference] = useState(readThemePreference);
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const about = useRef<HTMLDialogElement>(null);
    const id = useId();
    useEffect(() => {
        const media = matchMedia("(prefers-color-scheme: dark)");
        function apply() {
            const theme = resolveTheme(preference, media.matches);
            document.documentElement.dataset.theme = theme;
            document.documentElement.style.colorScheme = theme;
            document.documentElement.style.backgroundColor =
                theme === "dark" ? "#131a1d" : "#fafafa";
            document
                .querySelector('meta[name="theme-color"]')
                ?.setAttribute(
                    "content",
                    theme === "dark" ? "#131a1d" : "#fafafa",
                );
        }
        apply();
        media.addEventListener("change", apply);
        return () => media.removeEventListener("change", apply);
    }, [preference]);
    useEffect(() => {
        if (!open) return;
        root.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
        function dismiss(event: PointerEvent) {
            if (!root.current?.contains(event.target as Node)) setOpen(false);
        }
        function escape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
                trigger.current?.focus();
                event.stopPropagation();
            }
        }
        document.addEventListener("pointerdown", dismiss);
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("pointerdown", dismiss);
            document.removeEventListener("keydown", escape);
        };
    }, [open]);

    function choose(next: ThemePreference) {
        setPreference(next);
        try {
            localStorage.setItem("cytv-theme", next);
        } catch {
            /* The selection still works for this tab. */
        }
    }

    return (
        <div className="theme-control" ref={root}>
            <button
                type="button"
                ref={trigger}
                className="settings-button"
                aria-label="Settings"
                aria-expanded={open}
                aria-controls={id}
                aria-haspopup="dialog"
                onClick={() => setOpen(!open)}
            >
                <Icon name="cog" size={22} />
            </button>
            {open && (
                <div
                    className="appearance-panel"
                    id={id}
                    role="dialog"
                    aria-label="Appearance settings"
                >
                    <h2>Appearance</h2>
                    <fieldset className="appearance-segments">
                        <legend className="sr-only">Color theme</legend>
                        <span
                            className="appearance-slider"
                            aria-hidden="true"
                            style={{
                                transform: `translateX(${options.findIndex((option) => option.value === preference) * 100}%)`,
                            }}
                        />
                        {options.map((option) => (
                            <label
                                key={option.value}
                                className={`appearance-option${preference === option.value ? " is-selected" : ""}`}
                            >
                                <input
                                    type="radio"
                                    className="sr-only"
                                    name={`theme-${id}`}
                                    value={option.value}
                                    checked={preference === option.value}
                                    onChange={() => choose(option.value)}
                                />
                                <Icon name={option.icon} size={20} />
                                <span>{option.label}</span>
                            </label>
                        ))}
                    </fieldset>
                    {canDevelop && (
                        <fieldset className="development-switch">
                            <legend>Local development</legend>
                            <p>
                                Real checks inspect this computer. Demo uses
                                fictional results. Switching clears TV-check
                                results and the demo sync queue; your imported
                                images stay in this tab.
                            </p>
                            {(["real", "demo"] as const).map((value) => (
                                <label key={value}>
                                    <input
                                        type="radio"
                                        name={"manager-mode-" + id}
                                        checked={mode === value}
                                        onChange={() => setMode(value)}
                                    />
                                    {value === "real" ? "Real" : "Demo"}
                                </label>
                            ))}
                        </fieldset>
                    )}
                    <button
                        type="button"
                        className="settings-about-button"
                        onClick={() => {
                            setOpen(false);
                            about.current?.showModal();
                        }}
                    >
                        About Clean Your TV Manager{" "}
                        <Icon name="info" size={18} />
                    </button>
                </div>
            )}
            <dialog
                ref={about}
                className="about-dialog"
                aria-labelledby="about-title"
                onClose={() => trigger.current?.focus()}
            >
                <div className="library-dialog-heading">
                    <h2 id="about-title">About Clean Your TV Manager</h2>
                    <button
                        type="button"
                        className="library-icon-button"
                        aria-label="Close About"
                        autoFocus
                        onClick={() => about.current?.close()}
                    >
                        <Icon name="close" size={22} />
                    </button>
                </div>
                <p>
                    A local web interface for setting up and managing compatible
                    Android TVs, built around Gathin’s CleanYourTV launcher and
                    tools. It is currently a preview of the planned management
                    experience.
                </p>
                <p>
                    Run the manager on a Windows laptop or desktop. The
                    interface adapts to small screens, but running the complete
                    manager directly on a phone is unsupported. Other computer
                    platforms have not been validated.
                </p>
                <p>
                    <strong>Use and limitations:</strong> The local service
                    checks installed computer tools without changing them. TV
                    connections, backups, transfers and recovery actions are not
                    implemented yet, so this build cannot change or restore a TV.
                    Do not rely on it to back up your TV settings. Setup
                    choices can be saved on this computer; imported image bytes
                    remain only until the manager is closed or reloaded. Local development also offers an
                    explicit Demo mode for reviewing fictional TV results.
                </p>
                <button
                    type="button"
                    className="button button-link"
                    onClick={() => {
                        about.current?.close();
                        onAcknowledgements();
                    }}
                >
                    Acknowledgements and licenses{" "}
                    <Icon name="arrow-right" size={18} />
                </button>
            </dialog>
        </div>
    );
}
