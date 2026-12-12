import { useEffect, useId, useRef, useState } from "react";
import {
    buildHelpPrompt,
    buildSetupHelpPrompt,
    connectionResults,
    DIAGNOSTIC_SCENARIOS,
} from "../diagnostics";
import type { DiagnosticScenario } from "../diagnostics";
import { AIHelp } from "./AIHelp";
import { Icon } from "./Icons";
import { useDevelopment } from "./DevelopmentContext";

export function ConnectionChecks({
    active,
    onResult,
    onOutcome,
    helpOnlyOnFailure = false,
}: {
    active: boolean;
    onResult?: (passed: boolean) => void;
    onOutcome?: (outcome: DiagnosticScenario | null) => void;
    helpOnlyOnFailure?: boolean;
}) {
    const { mode } = useDevelopment();
    const id = useId();
    const [scenario, setScenario] = useState<DiagnosticScenario>("authorized");
    const [result, setResult] = useState<DiagnosticScenario | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [running, setRunning] = useState(true);
    const reportResult = useRef(onResult);
    reportResult.current = onResult;
    const reportOutcome = useRef(onOutcome);
    reportOutcome.current = onOutcome;
    useEffect(() => {
        if (!active) return;
        setRunning(true);
        setResult(null);
        reportOutcome.current?.(null);
        reportResult.current?.(false);
        if (mode !== "demo") {
            setRunning(false);
            return;
        }
        const timer = setTimeout(() => {
            setResult(scenario);
            reportOutcome.current?.(scenario);
            setRunning(false);
            reportResult.current?.(scenario === "authorized");
        }, 1000);
        return () => clearTimeout(timer);
    }, [active, scenario, attempt, mode]);
    return (
        <section
            className="connection-checks"
            aria-label="Connection diagnostics"
        >
            {mode === "demo" && <p className="diagnostic-note">Demo results are fictional; no TV has been contacted.</p>}
            {mode === "demo" && (
                <details className="demo-controls">
                    <summary>Demo controls</summary>
                    <p>
                        Choose an example outcome to review its instructions.
                        This control will not appear in the connected manager.
                    </p>
                    <div className="diagnostic-controls">
                        <label htmlFor={id}>
                            Connection outcome
                            <select
                                id={id}
                                value={scenario}
                                onChange={(event) => {
                                    setScenario(
                                        event.target
                                            .value as DiagnosticScenario,
                                    );
                                    setResult(null);
                                    onResult?.(false);
                                }}
                            >
                                {Object.entries(DIAGNOSTIC_SCENARIOS).map(
                                    ([value, item]) => (
                                        <option key={value} value={value}>
                                            {item.label}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                    </div>
                </details>
            )}
            <button
                type="button"
                className="button"
                disabled={running || mode !== "demo"}
                onClick={() => {
                    setResult(null);
                    onResult?.(false);
                    setAttempt((value) => value + 1);
                }}
            >
                <Icon name="refresh" size={17} />
                {running ? "Preparing results…" : "Check again"}
            </button>
            <ol
                className="diagnostic-list"
                aria-label="Numbered connection results"
            >
                {connectionResults(result).map((check, index) => (
                    <li key={check.label} data-status={check.status}>
                        <span className="diagnostic-number">{index + 1}</span>
                        <span>{check.label}</span>
                        <strong>
                            {check.status === "passed"
                                ? "Passed"
                                : check.status === "failed"
                                  ? "Failed"
                                  : "Not run"}
                        </strong>
                    </li>
                ))}
            </ol>
            <div className="diagnostic-guidance" role="status">
                {mode !== "demo" ? (
                    <>
                        <strong>
                            TV connection checks are not available yet
                        </strong>
                        <p>
                            The local service can inspect computer tools, but
                            its TV connection adapter is not implemented. These
                            checks have not run. No TV has been contacted;
                            retrying cannot establish a connection in this
                            version.
                        </p>
                    </>
                ) : result ? (
                    <>
                        <strong>
                            {result === "authorized"
                                ? "Connection checks complete"
                                : `Check ${DIAGNOSTIC_SCENARIOS[result].failed + 1} needs attention`}
                        </strong>
                        <p>{DIAGNOSTIC_SCENARIOS[result].guidance}</p>
                        {result === "adb-missing" && (
                            <a
                                href="https://developer.android.com/tools/releases/platform-tools"
                                target="_blank"
                                rel="noreferrer"
                            >
                                Download Android Platform Tools{" "}
                                <Icon name="external" size={14} />
                            </a>
                        )}
                    </>
                ) : (
                    <p>
                        Waiting one second before preparing the numbered
                        results…
                    </p>
                )}
            </div>
            {(!helpOnlyOnFailure || mode !== "demo" || (result && result !== "authorized")) && <AIHelp
                prompt={
                    mode === "demo"
                        ? buildHelpPrompt(
                              "Connecting to or adopting the selected TV",
                              result,
                          )
                        : buildSetupHelpPrompt("connect-identify", {
                              "Connection results":
                                  "All not run. TV connection adapter is not implemented. No device contacted.",
                          })
                }
            />}
        </section>
    );
}
