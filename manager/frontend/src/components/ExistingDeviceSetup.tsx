import { useEffect, useRef, useState } from "react";
import { ComputerChecks } from "./ComputerChecks";
import { TVConnection } from "./TVConnection";
import { ConnectionChecks } from "./ConnectionChecks";
import type { DiagnosticScenario } from "../diagnostics";
import { useDevelopment } from "./DevelopmentContext";
import { AIHelp } from "./AIHelp";
import { buildSetupHelpPrompt } from "../diagnostics";
import { DEVICE_STAGES } from "../workflow";
import type { SampleDevice } from "../pages/MyDevices";

const inventoryGroups = [
    { title: "Home screen settings", description: "Appearance, layout and clock settings supported by the launcher." },
    { title: "Installed apps", description: "Apps on the TV and whether they are enabled or disabled." },
    { title: "TV wallpapers", description: "Images accessible in the launcher's wallpaper folder. Copying them to this computer is a separate action." },
];
export function ExistingDeviceSetup({
    active,
    devices,
    selectedDevice,
    onPick,
    onManage,
}: {
    active: boolean;
    devices: SampleDevice[];
    selectedDevice?: SampleDevice;
    onPick: (device: SampleDevice | null) => void;
    onManage: (checked: boolean) => void;
}) {
    const { mode, canDevelop } = useDevelopment();
    const [stage, setStage] = useState(0);
    const [toolsReady, setToolsReady] = useState(false);
    const [connectionReady, setConnectionReady] = useState(false);
    // Capture the device chosen on the list, before discovery can change the selection.
    const [savedDevice] = useState(selectedDevice);
    const [outcome, setOutcome] = useState<DiagnosticScenario | null>(null);
    const [usingOtherConnection, setUsingOtherConnection] = useState(false);
    const [method, setMethod] = useState<"network" | "usb">("network");
    const [skipped, setSkipped] = useState<number[]>([]);
    const [showError, setShowError] = useState(false);
    const title = useRef<HTMLHeadingElement>(null);
    const error = useRef<HTMLParagraphElement>(null);
    const reason =
        stage === 0 && !toolsReady
            ? "Complete the computer checks. Open Installation help for anything missing, then check again."
            : stage === 1 && !connectionReady
              ? "Complete the connection checks. Real TV connections are not implemented yet."
              : stage === 2 && !(mode === "demo" && connectionReady)
                ? "Complete the connection checks before opening management. A real TV inventory is not available in this build."
                : "";
    useEffect(() => {
        if (active) {
            scrollTo({ top: 0 });
            title.current?.focus({ preventScroll: true });
        }
    }, [active, stage]);
    function move(next: number) {
        if (next < stage) {
            setConnectionReady(false);
            setOutcome(null);
        }
        setStage(next);
        setShowError(false);
    }
    function proceed() {
        if (reason) {
            setShowError(true);
            requestAnimationFrame(() => {
                error.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                });
                error.current?.focus({ preventScroll: true });
            });
            return;
        }
        const remainingSkipped = skipped.filter((index) => index !== stage);
        setSkipped(remainingSkipped);
        if (stage === 2) onManage(!remainingSkipped.length);
        else move(stage + 1);
    }
    return (
        <div className="existing-device-setup existing-device-setup--sequential">
            <ol
                className="device-stage-strip"
                aria-label="Existing-TV progress"
            >
                {DEVICE_STAGES.map((label, index) => (
                    <li
                        key={label}
                        aria-current={stage === index ? "step" : undefined}
                    >
                        <button
                            disabled={index >= stage}
                            onClick={() => move(index)}
                        >
                            <span>{index + 1}</span>
                            {label}
                            {skipped.includes(index) && <small>Skipped</small>}
                        </button>
                    </li>
                ))}
            </ol>
            <header className="device-flow-heading">
                <h2 ref={title} tabIndex={-1}>
                    {DEVICE_STAGES[stage]}
                </h2>
                <p>
                    Step {stage + 1} of 4
                    {selectedDevice ? ` - ${selectedDevice.name}` : ""}
                </p>
            </header>
            {stage === 0 ? (
                <>
                    <p>
                        We first check the tools on this computer. Your existing
                        launcher does not need to be rebuilt or reinstalled.
                    </p>
                    <ComputerChecks
                        active={active}
                        mode="existing"
                        onResult={(ready) => {
                            setToolsReady(ready);
                            if (!ready) {
                                setConnectionReady(false);
                                setOutcome(null);
                            }
                        }}
                    />
                </>
            ) : stage === 1 ? (
                <>
                    <p>
                        Keep the TV awake and your remote or another independent
                        control method ready. Addresses, ports and authorization
                        can change between sessions.
                    </p>
                    {savedDevice && !usingOtherConnection ? (
                        <>
                            <p className="diagnostic-note">
                                {mode === "demo"
                                    ? `Checking ${savedDevice.name} with fictional Demo results. No TV is contacted.`
                                    : "Automatic reconnection is not available yet. No saved connection details have been checked and no TV has been contacted."}
                            </p>
                            <ConnectionChecks active={active} onResult={setConnectionReady} onOutcome={setOutcome} helpOnlyOnFailure />
                            {(mode !== "demo" || (outcome && outcome !== "authorized")) && (
                                <button className="button button-outline" onClick={() => { setConnectionReady(false); setUsingOtherConnection(true); }}>
                                    Connection help and other details
                                </button>
                            )}
                        </>
                    ) : (
                        <>
                            {savedDevice && (
                                <button className="button button-link" onClick={() => { setConnectionReady(false); setOutcome(null); onPick(savedDevice); setUsingOtherConnection(false); }}>
                                    Try the saved TV again
                                </button>
                            )}
                            <fieldset className="task-options">
                                <legend>Connection method</legend>
                                {(["network", "usb"] as const).map((value) => (
                                    <label key={value}>
                                        <input type="radio" name="existing-method" checked={method === value} onChange={() => { setMethod(value); setConnectionReady(false); }} />
                                        {value === "network" ? "Wi-Fi / local network" : "Supported USB data connection"}
                                    </label>
                                ))}
                            </fieldset>
                            <TVConnection key={method} active={active} method={method} devices={devices} onPick={(device) => { setConnectionReady(false); onPick(device); }} onResult={setConnectionReady} />
                        </>
                    )}
                </>
            ) : (
                <>
                    <p>
                        {mode === "demo" && connectionReady ? "The examples below show what this page will check. No TV information was read." : "This manager cannot read the TV's setup yet. Once connected, it will check the areas below before you choose what to manage. Changes will need your confirmation."}
                    </p>
                    <div className="diagnostic-list" aria-label="TV setup inventory">
                        {inventoryGroups.map((group) => (
                            <div className="diagnostic-guidance" key={group.title}>
                                <strong>{group.title}</strong>
                                <p>{group.description}</p>
                                <p>{mode === "demo" && connectionReady ? "Demo example only; no TV data was read." : "Not available; no TV data has been read."}</p>
                            </div>
                        ))}
                    </div>
                    <AIHelp
                        prompt={buildSetupHelpPrompt("review-import", {
                            "TV model": selectedDevice?.model ?? "Not verified",
                            "Accessible files":
                                "No real inventory has been read.",
                            Mode: mode,
                        })}
                    />
                </>
            )}
            {showError && reason && (
                <p
                    ref={error}
                    tabIndex={-1}
                    className="inline-error"
                    role="alert"
                >
                    {reason}
                </p>
            )}
            <footer className="device-flow-footer">
                <div>
                    {stage > 0 && (
                        <button
                            className="button button-link"
                            onClick={() => move(stage - 1)}
                        >
                            Back
                        </button>
                    )}
                </div>
                <button className="button button-primary" onClick={proceed}>
                    {stage === 2 ? "Continue to Manage TV" : "Continue"}
                </button>
            </footer>
            {canDevelop && (
                <div className="development-skip">
                    <button
                        className="button button-link"
                        onClick={() => {
                            setSkipped([...new Set([...skipped, stage])]);
                            if (stage === 2) onManage(false);
                            else move(stage + 1);
                        }}
                    >
                        Skip this check for local development
                    </button>
                    <p>
                        Skipped checks do not verify a connection or authorize
                        TV actions.
                    </p>
                </div>
            )}
        </div>
    );
}
