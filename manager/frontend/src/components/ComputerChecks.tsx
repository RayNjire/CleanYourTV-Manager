import { useEffect, useRef, useState } from "react";
import { AIHelp } from "./AIHelp";
import { Icon } from "./Icons";
import { useDevelopment } from "./DevelopmentContext";
import { checkComputer } from "../api";
import type { ToolCheck } from "../api";
import { requirementGuides } from "../requirementGuides";
import { buildSetupHelpPrompt } from "../diagnostics";

const toolIcons = { python: "python", adb: "android", java: "java", sdk: "layers" } as const;

export function ComputerChecks({
    active,
    mode,
    onResult,
}: {
    active: boolean;
    mode: "new" | "existing";
    onResult?: (ready: boolean) => void;
}) {
    const { mode: managerMode } = useDevelopment();
    const [attempt, setAttempt] = useState(0);
    const [running, setRunning] = useState(false);
    const [checks, setChecks] = useState<ToolCheck[]>([]);
    const [error, setError] = useState("");
    const report = useRef(onResult);
    report.current = onResult;
    const tools =
        mode === "new" ? requirementGuides : requirementGuides.slice(0, 2);
    useEffect(() => {
        if (!active) return;
        const controller = new AbortController();
        let timedOut = false;
        setRunning(true);
        setChecks([]);
        setError("");
        report.current?.(false);
        const timeout = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, 30000);
        // Let the page appear before starting read-only probes on the computer.
        const timer = setTimeout(async () => {
            try {
                if (managerMode === "demo") {
                    setChecks(
                        tools.map((tool) => ({
                            id: tool.id,
                            status: "passed",
                            message:
                                "Fictional installed tool for the demo walkthrough.",
                            version: null,
                            location: null,
                        })),
                    );
                    report.current?.(true);
                } else {
                    const result = await checkComputer(mode, controller.signal);
                    if (controller.signal.aborted) return;
                    setChecks(result.checks);
                    report.current?.(result.ready);
                }
            } catch (failure) {
                if (controller.signal.aborted && !timedOut) return;
                setError(
                    timedOut
                        ? "The check took too long. Restart Start Manager.cmd, then try again."
                        : failure instanceof TypeError
                          ? "The computer checker could not be reached. Close the manager terminal, open Start Manager.cmd again and retry. The same launcher starts both the website and its checker."
                          : failure instanceof Error
                            ? failure.message
                            : "The computer check could not finish. Restart Start Manager.cmd and retry.",
                );
            } finally {
                clearTimeout(timeout);
                if (!controller.signal.aborted || timedOut) setRunning(false);
            }
        }, 1000);
        return () => {
            controller.abort();
            clearTimeout(timer);
            clearTimeout(timeout);
        };
    }, [active, attempt, mode, managerMode]);
    return (
        <section className="computer-checks" aria-label="Computer requirements">
            <div className="section-heading readiness-section-heading">
                <h2>
                    {mode === "new"
                        ? "Prepare this computer for a new TV"
                        : "Check this computer before reconnecting"}
                </h2>
                <button
                    type="button"
                    className="button button-outline"
                    disabled={running}
                    onClick={() => setAttempt((value) => value + 1)}
                >
                    <Icon name="refresh" size={17} />
                    {running ? "Checking this computer…" : "Check again"}
                </button>
            </div>
            <p>
                Keep this manager running on your Windows laptop or desktop.
                Python runs its local service. Android Platform Tools provide
                ADB for future TV connections.
                {mode === "new"
                    ? " A new launcher build also needs JDK 17 and the Android SDK versions below."
                    : " Managing an existing installation does not require rebuilding its launcher, so Java and the Android SDK are not checked here."}{" "}
                These checks read tool versions and installed files; they do not
                contact a TV.
            </p>
            {error && (
                <div className="inline-error" role="alert">
                    <strong>The computer check did not finish</strong>
                    <p>{error}</p>
                </div>
            )}
            <div className="requirement-list">
                {tools.map((tool, index) => {
                    const check = checks.find((item) => item.id === tool.id);
                    return (
                        <section className="row requirement-row" key={tool.id}>
                            <div className="requirement-copy">
                                <h3>
                                    <Icon name={toolIcons[tool.id]} size={30} />
                                    <span>{index + 1}. {tool.name}</span>
                                </h3>
                                <p>{tool.purpose}</p>
                            </div>
                            <span
                                className={
                                    "status " +
                                    (check?.status === "passed"
                                        ? "status-success"
                                        : check
                                          ? "status-warning"
                                          : "status-neutral")
                                }
                            >
                                {running
                                    ? "Checking"
                                    : check?.status === "passed"
                                      ? "Passed"
                                      : check?.status === "missing"
                                        ? "Missing"
                                        : check?.status === "incompatible"
                                          ? "Needs a different version"
                                          : check?.status === "error"
                                            ? "Check failed"
                                            : "Not verified"}
                            </span>
                            {check && (
                                <div className="requirement-result">
                                    <p>{check.message}</p>
                                    {check.version && (
                                        <p>
                                            <strong>Version:</strong>{" "}
                                            {check.version}
                                        </p>
                                    )}
                                    {check.location && (
                                        <p className="tool-location">
                                            <strong>Found at:</strong>{" "}
                                            <code>{check.location}</code>
                                        </p>
                                    )}
                                </div>
                            )}
                            <details
                                className="requirement-guide"
                                open={!!check && check.status !== "passed"}
                            >
                                <summary>
                                    Installation help: {tool.name}
                                </summary>
                                <ol className="instruction-list">
                                    {tool.steps.map((step) => (
                                        <li key={step}>{step}</li>
                                    ))}
                                </ol>
                                <a
                                    href={tool.href}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {tool.link}{" "}
                                    <Icon name="external" size={15} />
                                </a>
                            </details>
                        </section>
                    );
                })}
            </div>
            <p className="diagnostic-note" role="status">
                {running
                    ? "Checks start automatically after one second. Each result will appear above."
                    : checks.length &&
                        checks.every((check) => check.status === "passed")
                      ? managerMode === "demo"
                          ? "Demo results only. No installed software was inspected."
                          : "Required tools were found. This does not establish TV compatibility or confirm a successful launcher build."
                      : "Follow Installation help for each missing or incompatible tool, then choose Check again. A missing tool stays unverified until a real check passes."}
            </p>
            <AIHelp
                prompt={buildSetupHelpPrompt("computer-readiness", {
                    "Required tools": tools.map((tool) => tool.name).join(", "),
                    "Tool results":
                        checks
                            .map(
                                (check) =>
                                    `${check.id}: ${check.status}${check.version ? " (" + check.version + ")" : ""}. ${check.message}`,
                            )
                            .join("\n") ||
                        error ||
                        "Checks have not completed.",
                    "Management route":
                        mode === "new"
                            ? "New TV installation"
                            : "Existing TV management",
                    Mode: managerMode,
                })}
            />
        </section>
    );
}
