import { useState } from "react";
import { AIHelp } from "./AIHelp";
import { useDevelopment } from "./DevelopmentContext";
import { buildSetupHelpPrompt } from "../diagnostics";
import { Icon } from "./Icons";

export function RecoveryPanel({
    onDemoRestore,
}: {
    onDemoRestore?: () => void;
}) {
    const { mode } = useDevelopment();
    const [open, setOpen] = useState(false);
    const [issue, setIssue] = useState(
        "The new Home screen is difficult to use",
    );
    const [reviewed, setReviewed] = useState(false);
    return (
        <section className="recovery-panel">
            <h2>Undo or recover</h2>
            <p>
                Use these optional recovery actions if something went wrong.
                Recovery depends on what actually changed and whether the TV
                still responds.
            </p>
            <button
                className="button button-recovery"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
            >
                <Icon name="undo" size={17} />
                Review recovery options
            </button>
            {open && (
                <div>
                    <label>
                        What went wrong?
                        <select
                            value={issue}
                            onChange={(event) => {
                                setIssue(event.target.value);
                                setReviewed(false);
                            }}
                        >
                            {[
                                "The new Home screen is difficult to use",
                                "An app or TV feature stopped working",
                                "The connection or computer stopped halfway",
                                "The TV does not start normally",
                            ].map((item) => (
                                <option key={item}>{item}</option>
                            ))}
                        </select>
                    </label>
                    <ol className="instruction-list">
                        <li>
                            <h3>Check what still works</h3>
                            <p>
                                Use the independent remote or control method.
                                Can you open the original Home screen and
                                Settings? If the TV cannot start or cannot be
                                controlled, this manager cannot promise
                                recovery. Follow your exact model’s official
                                support instructions; do not repeatedly install
                                apps or disconnect power during an operation.
                            </p>
                        </li>
                        <li>
                            <h3>
                                Return to the original Home screen where
                                possible
                            </h3>
                            <p>
                                If only the temporary trial is open, press Home
                                to return to the original default. If the
                                default was changed, use the TV’s supported
                                Home-app setting to select its original
                                launcher. Keep the original launcher installed
                                and enabled.
                            </p>
                        </li>
                        <li>
                            <h3>Review the saved record for this TV</h3>
                            <p>
                                Reconnect to the same TV and compare its current
                                state with its verified recovery record.
                                Re-enable only apps that this manager actually
                                disabled, restore supported settings from that
                                record, and verify each result. A settings
                                backup is not a full firmware backup.
                            </p>
                        </li>
                        <li>
                            <h3>Try normal controls again before resuming</h3>
                            <p>
                                Check Home, Settings, your inputs and the
                                affected apps. Remove a newly added launcher
                                only after the original works and a verified
                                recovery action supports removal. Keep the
                                recovery files and original images.
                            </p>
                        </li>
                    </ol>
                    <p className="inline-error">
                        This build has no TV operation history or verified
                        recovery files. Automatic restore is unavailable.
                        Nothing here sends commands to a TV.
                    </p>
                    <button className="button button-recovery" disabled>
                        <Icon name="undo" size={17} />
                        Restore verified TV changes — unavailable
                    </button>
                    {mode === "demo" && onDemoRestore && (
                        <>
                            <button
                                className="button button-recovery"
                                onClick={() => {
                                    onDemoRestore();
                                    setReviewed(true);
                                }}
                            >
                                <Icon name="undo" size={17} />
                                Simulate returning to the original Home screen
                            </button>
                            {reviewed && (
                                <p role="status">
                                    The demo Home choice is back to Original. No
                                    TV state was inspected or restored. Repeat
                                    any failed control checks before continuing.
                                </p>
                            )}
                        </>
                    )}
                    <AIHelp
                        prompt={buildSetupHelpPrompt("functionality", {
                            "Recovery issue": issue,
                            "Operation record":
                                "No real operations, verified backup or restore adapter exist in this build.",
                            Mode: mode,
                        })}
                    />
                </div>
            )}
        </section>
    );
}
