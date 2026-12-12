import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons";
import { TVConnection } from "../components/TVConnection";
import { AppInventory, exampleApps } from "../components/AppInventory";
import { RecoveryPanel } from "../components/RecoveryPanel";
import { useDevelopment } from "../components/DevelopmentContext";
import { ComputerChecks } from "../components/ComputerChecks";
import { AIHelp } from "../components/AIHelp";
import { useWallpaperLibrary } from "../components/WallpaperLibraryContext";
import { buildSetupHelpPrompt } from "../diagnostics";
import {
    controlTasks,
    finishTasks,
    optionalFeatures,
    setupCopy,
} from "../setupContent";
import {
    clearSetupDraft,
    readSetupDraft,
    saveSetupDraft,
    SETUP_WALLPAPER_TARGET,
} from "../setupDraft";
import { getApplicableControlTasks, SETUP_STEPS } from "../workflow";
import type { SetupStepId } from "../workflow";
import type { SampleDevice } from "./MyDevices";
import { WallpaperLibrary } from "./WallpaperLibrary";
import { PersonalizationPanel } from "../components/PersonalizationPanel";
import { useSync } from "../components/SyncContext";
import { Toast } from "../components/Toast";

const CompletionScene = lazy(() => import("../components/CompletionScene"));

interface SetupWizardProps {
    active: boolean;
    devices: SampleDevice[];
    onSaveDevice: (device: SampleDevice) => void;
    onOpenDevices: () => void;
    onExit: () => void;
}
type Answer = "works" | "problem" | "na";

export function SetupWizard({
    active,
    devices,
    onSaveDevice,
    onOpenDevices,
    onExit,
}: SetupWizardProps) {
    const { mode, canDevelop } = useDevelopment();
    const demo = mode === "demo";
    const [toolsReady, setToolsReady] = useState(false);
    const [showErrors, setShowErrors] = useState(false);
    const [toast, setToast] = useState<{ id: number; message: string; kind: "warning" | "error" } | null>(null);
    const toastId = useRef(0);
    function notify(message: string, kind: "warning" | "error") {
        setToast({ id: ++toastId.current, message, kind });
    }
    const [skipped, setSkipped] = useState<SetupStepId[]>([]);
    const [saved, setSaved] = useState(readSetupDraft);
    const [resumePrompt, setResumePrompt] = useState(!!saved);
    const [stepId, setStepId] = useState<SetupStepId>("computer-readiness");
    const [highest, setHighest] = useState(0);
    const [preparation, setPreparation] = useState<string[]>(
        saved?.preparation ?? [],
    );
    const [controlMethod, setControlMethod] = useState(
        saved?.controlMethod ?? "remote",
    );
    const [method, setMethod] = useState<"network" | "usb">(
        saved?.connectionMethod ?? "network",
    );
    const [deviceId, setDeviceId] = useState(saved?.deviceId ?? "");
    const [nickname, setNickname] = useState(saved?.nickname ?? "");
    const [connected, setConnected] = useState(false);
    const [recoveryReady, setRecoveryReady] = useState(false);
    const [kept, setKept] = useState<string[]>(
        saved?.keptFeatures ?? optionalFeatures.map((item) => item.id),
    );
    const [appChoices, setAppChoices] = useState<Record<string, boolean>>({});
    const [appliedDisabledFeatures, setAppliedDisabledFeatures] = useState<string[]>([]);
    const [installed, setInstalled] = useState(false);
    const [opened, setOpened] = useState(false);
    const [tryingNew, setTryingNew] = useState(false);
    const [answers, setAnswers] = useState<Record<string, Answer>>({});
    const [homeChoice, setHomeChoice] = useState<"original" | "new">(
        "original",
    );
    const [security, setSecurity] = useState<Record<string, string>>({});
    const [complete, setComplete] = useState(false);
    const [storageOk, setStorageOk] = useState(true);
    const [resumeNote, setResumeNote] = useState("");
    const [review, setReview] = useState<"features" | "home" | null>(null);
    const reviewDialog = useRef<HTMLDialogElement>(null);
    const wallpaperReview = useRef<{ openReview: () => void }>(null);
    const library = useWallpaperLibrary();
    const sync = useSync();
    const syncTargetId = deviceId || SETUP_WALLPAPER_TARGET;
    const home = sync.homeDefault(syncTargetId);
    function setHome(value: "original" | "new") { sync.setHomeDefault(syncTargetId, value); }
    const syncTargetName = nickname.trim() || devices.find((device) => device.id === deviceId)?.reportedName || "New TV draft";
    const wallpaperIds = library.selection(SETUP_WALLPAPER_TARGET);
    const currentIndex = SETUP_STEPS.findIndex((step) => step.id === stepId);
    const copy = setupCopy[stepId];
    const target = devices.find((device) => device.id === deviceId);
    const reportedName =
        target?.reportedName ??
        (deviceId === "demo-manual-tv"
            ? "Android TV (demonstration)"
            : "Not read yet");
    const displayName = nickname.trim() || reportedName;
    const disabledFeatures = optionalFeatures.filter(
        (item) => !item.required && !kept.includes(item.id),
    );
    const appChanges = exampleApps.filter(
        (app) =>
            appChoices[app.id] !== undefined &&
            appChoices[app.id] !== app.enabled,
    );
    const changeCount = disabledFeatures.length + appChanges.length;
    const confirmedDisabled = demo ? appliedDisabledFeatures.filter((id) => !kept.includes(id)) : [];
    const applicableControlTasks = getApplicableControlTasks(confirmedDisabled);
    const excludedChecks = controlTasks.filter((task) => !applicableControlTasks.some((included) => included.id === task.id));
    const controlsReady = applicableControlTasks.every(
        (task) =>
            answers[task.id] === "works" ||
            (task.optional && answers[task.id] === "na"),
    );
    const securityReady = finishTasks
        .filter((task) => task.id !== "reconnect")
        .every(
            (task) =>
                security[task.id] === "done" ||
                (task.id === "usb-debug" &&
                    method !== "usb" &&
                    security[task.id] === "unused") ||
                (task.id === "network-debug" &&
                    method !== "network" &&
                    security[task.id] === "unused"),
        );

    function writeDraft() {
        return saveSetupDraft({
            stepId,
            nickname: nickname.trim(),
            deviceId,
            controlMethod,
            connectionMethod: method,
            preparation,
            keptFeatures: kept,
            wallpaperIds,
            updatedAt: new Date().toISOString(),
        });
    }
    useEffect(() => {
        if (active && !resumePrompt && !complete) setStorageOk(writeDraft());
    }, [
        active,
        resumePrompt,
        complete,
        stepId,
        nickname,
        deviceId,
        controlMethod,
        method,
        preparation,
        kept,
        wallpaperIds,
    ]);
    useEffect(() => {
        if (review) reviewDialog.current?.showModal();
        else reviewDialog.current?.close();
    }, [review]);
    useEffect(() => { setHomeChoice(home); }, [syncTargetId, home]);
    useEffect(() => {
        if (!active) return;
        scrollTo({ top: 0 });
        const frame = requestAnimationFrame(() =>
            document
                .querySelector<HTMLElement>(".wizard-heading")
                ?.focus({ preventScroll: true }),
        );
        return () => cancelAnimationFrame(frame);
    }, [active, stepId, resumePrompt, complete]);

    function move(next: SetupStepId) {
        const index = SETUP_STEPS.findIndex((step) => step.id === next);
        setShowErrors(false);
        setToast(null);
        setStepId(next);
        setHighest((value) => Math.max(value, index));
        setReview(null);
    }
    function next() {
        move(
            SETUP_STEPS[Math.min(currentIndex + 1, SETUP_STEPS.length - 1)].id,
        );
    }
    function invalidateEvidence() {
        setConnected(false);
        setAppChoices({});
        setRecoveryReady(false);
        setInstalled(false);
        setOpened(false);
        setTryingNew(false);
        setAnswers({});
        setAppliedDisabledFeatures([]);
        setSecurity({});
        setHomeChoice("original");
    }
    function resume() {
        invalidateEvidence();
        const returnToConnection =
            SETUP_STEPS.findIndex(
                (step) => step.id === (saved?.stepId ?? stepId),
            ) >= 2;
        const prepared = ["power", "control", "connection"].every((id) =>
            preparation.includes(id),
        );
        const returnIndex = returnToConnection ? (prepared ? 2 : 1) : 0;
        setHighest(returnIndex);
        setStepId(SETUP_STEPS[returnIndex].id);
        setResumePrompt(false);
        setResumeNote(
            "Your choices were restored. Connection, installation, backup and TV-check results must be established again. No TV operation has resumed. Imported image files must be added again after a reload.",
        );
    }
    function startOver() {
        clearSetupDraft();
        setSaved(null);
        setAppChoices({});
        invalidateEvidence();
        setPreparation([]);
        setDeviceId("");
        setNickname("");
        setSkipped([]);
        setShowErrors(false);
        setKept(optionalFeatures.map((item) => item.id));
        library.replaceSelection(SETUP_WALLPAPER_TARGET, []);
        setStepId("computer-readiness");
        setHighest(0);
        setResumePrompt(false);
        setResumeNote("");
        setComplete(false);
    }
    function saveDevice() {
        if (!deviceId || !connected) return;
        onSaveDevice({
            id: deviceId,
            reportedName,
            name: nickname.trim() || reportedName,
            model: target?.model ?? "Android TV · demonstration identity",
        });
    }
    const reason =
        stepId === "computer-readiness" && !toolsReady
            ? "Complete the computer checks. Open Installation help for each missing tool, then choose Check again."
            : stepId === "prepare-tv" &&
                !["power", "control", "connection"].every((id) =>
                    preparation.includes(id),
                )
              ? "Confirm each preparation item below. The instructions above its checkbox explain what to do."
              : stepId === "connect-identify" && !connected
                ? "Choose your TV and complete its connection checks. TV connections are not implemented in Real mode yet."
                : stepId === "compatibility" && !demo
                  ? "TV compatibility cannot be verified until the TV inspection adapter is implemented."
                  : stepId === "backup-recovery" && !recoveryReady
                    ? "A verified recovery record is required before TV changes. Backup creation is not implemented in Real mode yet."
                    : stepId === "install-launcher" && (!installed || !opened)
                      ? "The new Home application must be installed and temporarily opened before checking it. TV installation is not implemented in Real mode yet."
                      : stepId === "functionality" && !controlsReady
                        ? "Record the result of each control check. Investigate problems using Review recovery options; optional features can be marked Not applicable."
                        : stepId === "finish-securely" && sync.blocked(syncTargetId)
                          ? "A sync job for this TV is still pending or needs attention. Open Background sync before closing debugging access."
                          : stepId === "finish-securely" && !securityReady
                          ? "Complete the instructions below. An item marked I need help remains unfinished."
                          : "";
    function fieldError(message: string) {
        return showErrors ? (
            <p className="inline-error" data-validation-error tabIndex={-1}>
                {message}
            </p>
        ) : null;
    }
    function continueSetup() {
        if (reason) {
            setShowErrors(true);
            notify(
                "A section needs your attention. Follow the message beside it.",
                "warning",
            );
            requestAnimationFrame(() => {
                const error = document.querySelector<HTMLElement>(
                    "[data-validation-error]",
                );
                error?.scrollIntoView({ behavior: "smooth", block: "center" });
                error?.focus({ preventScroll: true });
            });
            return;
        }
        setSkipped((previous) => previous.filter((id) => id !== stepId));
        if (stepId === "optional-debloat" && changeCount) {
            setReview("features");
            return;
        }
        if (stepId === "connect-identify") saveDevice();
        if (stepId === "functionality" && homeChoice !== home) {
            setReview("home");
            return;
        }
        if (stepId === "personalize") {
            wallpaperReview.current?.openReview();
            return;
        }
        if (stepId === "finish-securely") {
            clearSetupDraft();
            setComplete(true);
            return;
        }
        next();
    }
    function mayVisit(index: number) {
        return index <= highest;
    }
    function togglePreparation(id: string, checked: boolean) {
        setPreparation(
            checked
                ? [...preparation, id]
                : preparation.filter((value) => value !== id),
        );
    }

    function renderContent() {
        switch (stepId) {
            case "computer-readiness":
                return (
                    <ComputerChecks
                        active={active}
                        mode="new"
                        onResult={setToolsReady}
                    />
                );
            case "prepare-tv":
                return (
                    <>
                        <h2>Before you begin</h2>
                        <ol className="instruction-list">
                            <li>
                                <h3>
                                    Turn on the TV and keep its screen visible
                                </h3>
                                <p>
                                    Leave the TV awake so you can read and
                                    approve any connection message. Keep it
                                    connected to stable power during
                                    installation or file transfers.
                                </p>
                                <label className="task-confirm">
                                    <input
                                        type="checkbox"
                                        checked={preparation.includes("power")}
                                        onChange={(event) =>
                                            togglePreparation(
                                                "power",
                                                event.target.checked,
                                            )
                                        }
                                    />
                                    My TV is on and I can see its screen
                                </label>
                                {!preparation.includes("power") &&
                                    fieldError(
                                        "Turn on the TV, make sure you can see its screen, then confirm this item.",
                                    )}
                            </li>
                            <li>
                                <h3>Check that you can control the TV</h3>
                                <p>
                                    A physical remote is useful, but an already
                                    working alternative is acceptable. You must
                                    be able to move around the TV, open Settings
                                    and approve a prompt without depending on
                                    this manager.
                                </p>
                                <fieldset className="task-options">
                                    <legend>My control method</legend>
                                    {[
                                        ["remote", "Physical remote"],
                                        ["phone", "Paired phone remote"],
                                        ["other", "Another working control"],
                                    ].map(([value, label]) => (
                                        <label key={value}>
                                            <input
                                                type="radio"
                                                name="control-method"
                                                checked={
                                                    controlMethod === value
                                                }
                                                onChange={() => {
                                                    setControlMethod(
                                                        value as typeof controlMethod,
                                                    );
                                                    togglePreparation(
                                                        "control",
                                                        false,
                                                    );
                                                }}
                                            />
                                            {label}
                                        </label>
                                    ))}
                                </fieldset>
                                {controlMethod !== "remote" && (
                                    <p>
                                        Pair and try your alternative first. A
                                        phone app cannot approve TV prompts
                                        until it is connected.{" "}
                                        <a
                                            href="https://support.google.com/googletv/answer/11136134?hl=en"
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            Google TV phone-remote instructions
                                        </a>
                                        .
                                    </p>
                                )}
                                <label className="task-confirm">
                                    <input
                                        type="checkbox"
                                        checked={preparation.includes(
                                            "control",
                                        )}
                                        onChange={(event) =>
                                            togglePreparation(
                                                "control",
                                                event.target.checked,
                                            )
                                        }
                                    />
                                    I can navigate the TV and open Settings with
                                    this method
                                </label>
                                {!preparation.includes("control") &&
                                    fieldError(
                                        "Choose and try a working control method, then confirm you can open Settings.",
                                    )}
                            </li>
                            <li>
                                <h3>Prepare the connection you will use</h3>
                                <fieldset className="task-options">
                                    <legend>Computer-to-TV connection</legend>
                                    {[
                                        ["network", "Wi-Fi / local network"],
                                        ["usb", "USB, if supported by this TV"],
                                    ].map(([value, label]) => (
                                        <label key={value}>
                                            <input
                                                type="radio"
                                                name="connection-method"
                                                checked={method === value}
                                                onChange={() => {
                                                    setMethod(
                                                        value as typeof method,
                                                    );
                                                    togglePreparation(
                                                        "connection",
                                                        false,
                                                    );
                                                    invalidateEvidence();
                                                }}
                                            />
                                            {label}
                                        </label>
                                    ))}
                                </fieldset>
                                <p>
                                    {method === "network"
                                        ? "Connect the computer and TV to the same trusted local network. Guest networks may prevent the devices from finding one another."
                                        : "Check your TV model’s documentation for a supported ADB data connection. A normal TV USB port is not automatically suitable; use the supported data cable and connection."}
                                </p>
                                <label className="task-confirm">
                                    <input
                                        type="checkbox"
                                        checked={preparation.includes(
                                            "connection",
                                        )}
                                        onChange={(event) =>
                                            togglePreparation(
                                                "connection",
                                                event.target.checked,
                                            )
                                        }
                                    />
                                    I have prepared the connection described
                                    above
                                </label>
                                {!preparation.includes("connection") &&
                                    fieldError(
                                        "Prepare the selected network or supported USB connection, then confirm this item.",
                                    )}
                            </li>
                        </ol>
                        <p>
                            Next: <strong>Find and connect to your TV</strong>{" "}
                            explains Developer options, debugging and the
                            details you need from the TV. If a preparation item
                            is unclear, open{" "}
                            <a href="#preparation-help">Help with this step</a>{" "}
                            below.
                        </p>
                    </>
                );
            case "connect-identify":
                return (
                    <>
                        <TVConnection
                            key={method}
                            active={active}
                            method={method}
                            devices={devices.filter(
                                (device) => device.id !== "demo-manual-tv",
                            )}
                            onPick={(device) => {
                                setDeviceId(device?.id ?? "");
                                setNickname(
                                    device &&
                                        device.name !== device.reportedName
                                        ? device.name
                                        : "",
                                );
                                invalidateEvidence();
                            }}
                            onResult={setConnected}
                        />
                        {deviceId && (
                            <>
                                <dl className="review-list">
                                    <div className="row">
                                        <dt>Name reported by the TV</dt>
                                        <dd>{reportedName}</dd>
                                    </div>
                                    <div className="row">
                                        <dt>Model and identity</dt>
                                        <dd>
                                            {target?.model ??
                                                "Fictional identity in Demo mode"}
                                        </dd>
                                    </div>
                                </dl>
                                <label className="nickname-field">
                                    Nickname in this manager (optional)
                                    <input
                                        value={nickname}
                                        maxLength={80}
                                        placeholder="For example, Living room"
                                        onChange={(event) =>
                                            setNickname(event.target.value)
                                        }
                                    />
                                </label>
                                <p>
                                    This changes only the name shown here. You
                                    can edit it later in My devices. The real
                                    manager must read the TV name after
                                    verifying its identity.
                                </p>
                            </>
                        )}
                        <p>
                            Already using this launcher?{" "}
                            <button
                                className="button-link"
                                onClick={onOpenDevices}
                            >
                                Connect an existing TV in My devices
                            </button>{" "}
                            instead of installing it again.
                        </p>
                    </>
                );
            case "compatibility":
                return (
                    <>
                        <h2>
                            Connection and compatibility are different checks
                        </h2>
                        <p>
                            The manager must verify the TV’s model, Android
                            version, firmware and installed launcher before
                            offering changes. A TV can accept a connection while
                            a particular installation or service change is still
                            unsupported.
                        </p>
                        <dl className="review-list">
                            <div className="row">
                                <dt>Selected TV</dt>
                                <dd>{displayName}</dd>
                            </div>
                            <div className="row">
                                <dt>Device evidence</dt>
                                <dd>
                                    {demo
                                        ? "Fictional identity for this walkthrough"
                                        : "No live TV evidence available"}
                                </dd>
                            </div>
                            <div className="row">
                                <dt>Installation and service changes</dt>
                                <dd>Compatibility not established</dd>
                            </div>
                        </dl>
                        <p>
                            Unknown compatibility will block real changes. It
                            will not be overridden by a checkbox or an AI
                            answer. Local development lets you skip this
                            unverified step to read the remaining instructions.
                            Skipping does not establish compatibility.
                        </p>
                    </>
                );
            case "backup-recovery":
                return (
                    <>
                        <h2>What must be saved before a change</h2>
                        <ol className="instruction-list">
                            <li>
                                <h3>The TV and its current software</h3>
                                <p>
                                    Record the model, firmware, installed
                                    launcher version and the identity of the TV.
                                    A recovery record for one TV must not be
                                    applied to another.
                                </p>
                            </li>
                            <li>
                                <h3>
                                    The settings and services that may change
                                </h3>
                                <p>
                                    Save the current Home-screen choice,
                                    launcher settings and enabled/disabled
                                    service states. Keep existing wallpaper
                                    files and the working launcher package where
                                    accessible.
                                </p>
                            </li>
                            <li>
                                <h3>
                                    Where the record is stored and what it can
                                    restore
                                </h3>
                                <p>
                                    The complete manager must show the local
                                    folder, saved files and their verification
                                    status. A settings record is not a full TV
                                    firmware backup and does not establish
                                    recovery from a TV that cannot start.
                                </p>
                            </li>
                        </ol>
                        <button
                            className="button"
                            disabled={!demo}
                            onClick={() => setRecoveryReady(true)}
                        >
                            {demo
                                ? recoveryReady
                                    ? "Demo recovery requirements reviewed"
                                    : "Simulate reviewing recovery requirements"
                                : "Create backup - unavailable"}
                        </button>
                        <p className="diagnostic-note">
                            Backup creation and verification are not
                            implemented. Demo records a fictional review only;
                            no backup files are created.
                        </p>
                        <div className="help-strip help-neutral">
                            <Icon name="info" size={24} />
                            <div>
                                <h3>If setup is interrupted</h3>
                                <p>
                                    Stop further changes after a power failure
                                    or lost connection. Reopen the manager,
                                    reconnect to the same TV and inspect what
                                    completed before deciding to continue or
                                    undo a supported change. Do not repeat an
                                    installation or transfer blindly.
                                </p>
                                <p>
                                    This build saves wizard choices only. A real
                                    operation history, validated backups and
                                    recovery actions must be implemented before
                                    TV changes are enabled.
                                </p>
                            </div>
                        </div>
                    </>
                );
            case "optional-debloat":
                return (
                    <>
                        <h2>Checked means keep enabled</h2>
                        <p>
                            Leave a feature checked to keep it. Unchecking an
                            eligible optional feature adds it to the proposed
                            disable list. Nothing changes as you click; the next
                            screen lists the exact choices for confirmation.
                            Disabling means turning a service off, not
                            uninstalling it.
                        </p>
                        <p className="muted">
                            These categories explain the available choices. The
                            complete manager must identify verified packages and
                            dependencies for your TV. An unclear or essential
                            component stays enabled.
                        </p>
                        <div className="feature-list">
                            {optionalFeatures.map((feature) => (
                                <section
                                    className="feature-choice"
                                    key={feature.id}
                                >
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={
                                                feature.required ||
                                                kept.includes(feature.id)
                                            }
                                            disabled={feature.required}
                                            onChange={(event) => {
                                                setKept(
                                                    event.target.checked
                                                        ? [...kept, feature.id]
                                                        : kept.filter(
                                                              (id) =>
                                                                  id !==
                                                                  feature.id,
                                                          ),
                                                );
                                                setAppliedDisabledFeatures([]);
                                                setAnswers({});
                                                setHomeChoice("original");
                                                setHighest((value) => Math.min(value, 5));
                                            }}
                                        />
                                        <strong>{feature.name}</strong>
                                        <span
                                            className={
                                                kept.includes(feature.id)
                                                    ? "status-success"
                                                    : "status-warning"
                                            }
                                        >
                                            {feature.required
                                                ? "Required · always enabled"
                                                : kept.includes(feature.id)
                                                  ? "Will stay enabled"
                                                  : "Will be disabled"}
                                        </span>
                                    </label>
                                    <p>{feature.purpose}</p>
                                    <p>{feature.consequence}</p>
                                </section>
                            ))}
                        </div>
                        <AppInventory
                            choices={appChoices}
                            onChange={(choices) => { setAppChoices(choices); setAppliedDisabledFeatures([]); setAnswers({}); setHomeChoice("original"); setHighest((value) => Math.min(value, 5)); }}
                        />
                        <p className="diagnostic-note">
                            Individual app choices stay in this tab only and are
                            included in the draft review. Real package changes
                            remain unavailable.
                        </p>
                        <button
                            type="button"
                            className="button button-link"
                            onClick={() => {
                                setKept(
                                    optionalFeatures.map((item) => item.id),
                                );
                                setAppChoices({});
                                setAppliedDisabledFeatures([]);
                                setAnswers({});
                                next();
                            }}
                        >
                            Keep everything and continue
                        </button>
                    </>
                );
            case "install-launcher":
                return (
                    <>
                        <p>
                            A launcher is the TV’s Home screen: the screen used
                            to find and open apps. The new launcher changes that
                            screen’s appearance. It does not replace your TV
                            firmware.
                        </p>
                        {!demo && (
                            <p className="diagnostic-note">
                                TV installation and launch controls are
                                unavailable until their verified backend
                                adapters are implemented.
                            </p>
                        )}
                        <ol className="instruction-list">
                            <li>
                                <h3>
                                    Build and verify the new Home application
                                </h3>
                                <p>
                                    The manager must prepare a compatible
                                    package and verify its signing identity.
                                    Android checks that an update was signed
                                    with the same developer key as the installed
                                    app. If the keys differ, Android rejects the
                                    update. Stop and check where both versions
                                    came from; removing a working launcher to
                                    force the update can lose its data and
                                    recovery path.
                                </p>
                            </li>
                            <li>
                                <h3>
                                    Add it while keeping your original Home
                                    screen
                                </h3>
                                <p>
                                    Installing sends the new Home application to
                                    the TV and adds it to its apps. Your TV
                                    display and the screen shown when you press
                                    Home stay as they are. Your original Home
                                    application remains installed and enabled.
                                    To see the new design, open it temporarily
                                    in step 3 below.
                                </p>
                                <button
                                    className="button"
                                    disabled={!demo || installed}
                                    onClick={() => setInstalled(true)}
                                >
                                    {installed
                                        ? "Demo: new application added"
                                        : demo
                                          ? "Simulate installing the new Home application"
                                          : "Install application - unavailable"}
                                </button>
                            </li>
                            <li>
                                <h3>Open it temporarily and look at your TV</h3>
                                <p>
                                    <strong>
                                        Your TV display will now change to the
                                        new Home screen.
                                    </strong>{" "}
                                    This is a temporary trial, while the
                                    original remains the default. If it opens
                                    correctly, continue to the next page to try
                                    your controls. You do not need to remove it
                                    or return to the original first. During
                                    those checks you will press Home to make
                                    sure the original still works, then reopen
                                    the new app. If you have a problem now,
                                    return to the original and review recovery
                                    options.
                                </p>
                                <button
                                    className="button"
                                    disabled={!demo || !installed}
                                    onClick={() => {
                                        setOpened(true);
                                        setTryingNew(true);
                                    }}
                                >
                                    {demo
                                        ? "Simulate trying the new Home screen"
                                        : "Try the new Home screen - unavailable"}
                                </button>
                                {tryingNew && (
                                    <p role="status">
                                        The demonstration is showing the
                                        temporary trial. No actual TV display
                                        was changed.
                                    </p>
                                )}
                            </li>
                        </ol>
                        {installed && (
                            <details className="recovery-actions">
                                <summary><Icon name="undo" size={18}/>Having a problem? Undo or recover</summary>
                                <p>These actions are optional. If the new screen opened correctly, continue to check your TV controls. You do not need to undo the trial first.</p>
                                {opened && <button className="button button-recovery" onClick={() => { setTryingNew(false); setHome("original"); setHomeChoice("original"); }}><Icon name="undo" size={17}/>Return to the original Home screen</button>}
                                <h3>Remove the newly added application</h3>
                                <p>
                                    Return to the original Home screen first.
                                    Then the newly added app can be removed if
                                    that operation is supported and verified.
                                    This never means deleting your original Home
                                    app.
                                </p>
                                <button
                                    className="button button-recovery"
                                    disabled={home === "new" || !demo}
                                    onClick={() => {
                                        setTryingNew(false);
                                        setInstalled(false);
                                        setOpened(false);
                                        setAnswers({});
                                        setSecurity({});
                                        setHighest(6);
                                    }}
                                >
                                    <Icon name="undo" size={17}/>Remove the newly added app
                                </button>
                            </details>
                        )}
                    </>
                );
            case "functionality":
                return (
                    <>
                        <p>
                            Do these tasks on the TV using the control method
                            you prepared. A problem is a reason to stop and
                            investigate. Optional features can be marked Not
                            applicable; essential controls must work.
                        </p>
                        {excludedChecks.length > 0 && <p className="feature-check-summary">Demo: {excludedChecks.map((task) => task.title).join("; ")} {excludedChecks.length === 1 ? "is" : "are"} excluded because you confirmed disabling {confirmedDisabled.join(" and ")} in Step 6. Excluded checks are not marked Passed. Bluetooth accessories are checked separately.</p>}
                        <ol className="instruction-list control-task-list">
                            {applicableControlTasks.map((task) => (
                                <li key={task.id}>
                                    <h3>{task.title}</h3>
                                    <p>{task.instruction}</p>
                                    <p>
                                        <strong>What to look for:</strong>{" "}
                                        {task.expected}
                                    </p>
                                    <fieldset className="task-options">
                                        <legend className="sr-only">
                                            Result: {task.title}
                                        </legend>
                                        {(
                                            [
                                                ["works", "Works"],
                                                [
                                                    "problem",
                                                    "There’s a problem",
                                                ],
                                                ...(task.optional
                                                    ? [["na", "Not applicable"]]
                                                    : []),
                                            ] as string[][]
                                        ).map(([value, label]) => (
                                            <label key={value}>
                                                <input
                                                    type="radio"
                                                    name={"task-" + task.id}
                                                    checked={
                                                        answers[task.id] ===
                                                        value
                                                    }
                                                    onChange={() => {
                                                        setAnswers({
                                                            ...answers,
                                                            [task.id]:
                                                                value as Answer,
                                                        });
                                                        setHomeChoice(
                                                            "original",
                                                        );
                                                    }}
                                                />
                                                {label}
                                            </label>
                                        ))}
                                    </fieldset>
                                    {(!answers[task.id] ||
                                        answers[task.id] === "problem") &&
                                        fieldError(
                                            "Record the result of this task. If something failed, review recovery options below before continuing.",
                                        )}{" "}
                                    {answers[task.id] === "problem" && (
                                        <p className="status-warning">
                                            Keep the original Home screen.
                                            Describe what happened in the help
                                            prompt below before making it
                                            permanent.
                                        </p>
                                    )}
                                </li>
                            ))}
                        </ol>
                        <section className="home-choice-section">
                            <h2>
                                Which screen should open when you press Home?
                            </h2>
                            <p>
                                Only after the essential checks work should you
                                consider the new screen as the default. Leaving
                                the original selected is a valid choice.
                            </p>
                            <fieldset className="task-options">
                                <legend>Default Home screen</legend>
                                <label className={home === "new" ? "recovery-option" : ""}>
                                    <input
                                        type="radio"
                                        name="default-home"
                                        checked={homeChoice === "original"}
                                        onChange={() =>
                                            setHomeChoice("original")
                                        }
                                    />
                                    Keep my original Home screen
                                </label>
                                <label>
                                    <input
                                        type="radio"
                                        name="default-home"
                                        checked={homeChoice === "new"}
                                        disabled={!demo || !controlsReady}
                                        onChange={() => setHomeChoice("new")}
                                    />
                                    Use the new Home screen when I press Home
                                </label>
                            </fieldset>
                            <p className="unavailable-choice">
                                {!controlsReady
                                    ? "The new default is unavailable until every essential check works and every optional check has a result."
                                    : !demo
                                      ? "Changing the default requires a verified TV adapter; this control is unavailable in Real mode."
                                      : "You can now review the new default. This changes only the demo choice."}
                            </p>
                            <p>You can change this choice later in My devices → select your TV → Default Home screen. Your original Home application stays installed and enabled.</p>
                            <p>
                                The original application stays installed and
                                enabled. What appears immediately after powering
                                on can vary by TV and its input/startup
                                settings.
                            </p>
                            {home === "new" && (
                                <button
                                    className="button button-recovery"
                                    onClick={() => {
                                        setHome("original");
                                        setHomeChoice("original");
                                    }}
                                >
                                    <Icon name="undo" size={17}/>Undo: use the original Home screen again
                                </button>
                            )}
                        </section>
                        <RecoveryPanel
                            onDemoRestore={() => {
                                setHome("original");
                                setHomeChoice("original");
                                setTryingNew(false);
                            }}
                        />
                    </>
                );
            case "personalize":
                return (
                    <>
                        <p>
                            Add or choose images below. Checked images form this
                            TV’s proposed collection; they are not transferred
                            just by selecting them. Keeping the current
                            appearance and choosing no new wallpapers is also
                            valid.
                        </p>
                        <WallpaperLibrary
                            embedded
                            active={active}
                            openingView="all"
                            deviceId={SETUP_WALLPAPER_TARGET}
                            syncTargetId={syncTargetId}
                            reviewRef={wallpaperReview}
                            onSynced={next}
                            deviceName={syncTargetName}
                            onOpenDevices={onOpenDevices}
                        />
                        <p className="muted">
                            The standalone Wallpaper Library remains available
                            later for ongoing management. Both views share the
                            same collection. Image bytes added in this tab must
                            be imported again after a reload.
                        </p>
                    </>
                );
            case "appearance":
                return <PersonalizationPanel targetId={syncTargetId} targetName={syncTargetName} selectionTargetId={SETUP_WALLPAPER_TARGET}/>;
            case "finish-securely":
                if (sync.blocked(syncTargetId)) return <section className="finish-sync-wait"><h2>Wait for this TV's sync jobs</h2><p>Keep the manager, computer and debugging connection available until copying, applying and verification finish. A failed job needs attention before you close the connection.</p><button className="button button-primary" onClick={sync.openDetails}>Open Background sync</button><p>You can return to Step 10 and keep adjusting your draft while the queue runs. Do not turn debugging off yet.</p></section>;
                return (
                    <>
                        <ol className="instruction-list">
                            {finishTasks.map((task) => (
                                <li key={task.id}>
                                    <h3>{task.title}</h3>
                                    <p>{task.instruction}</p>
                                    <p>{task.expected}</p>
                                    {task.id === "reconnect" && (
                                        <p>
                                            <button
                                                className="button-link"
                                                onClick={onOpenDevices}
                                            >
                                                Open the reconnect guide in My
                                                devices
                                            </button>{" "}
                                            when you return. You do not need to
                                            repeat new-TV installation.
                                        </p>
                                    )}
                                    {task.id !== "reconnect" && (
                                        <>
                                            <fieldset className="task-options">
                                                <legend className="sr-only">
                                                    Result: {task.title}
                                                </legend>
                                                <label>
                                                    <input
                                                        type="radio"
                                                        name={
                                                            "finish-" + task.id
                                                        }
                                                        checked={
                                                            security[
                                                                task.id
                                                            ] === "done"
                                                        }
                                                        onChange={() =>
                                                            setSecurity({
                                                                ...security,
                                                                [task.id]:
                                                                    "done",
                                                            })
                                                        }
                                                    />
                                                    I completed this instruction
                                                </label>
                                                {((task.id === "usb-debug" &&
                                                    method !== "usb") ||
                                                    (task.id ===
                                                        "network-debug" &&
                                                        method !==
                                                            "network")) && (
                                                    <label>
                                                        <input
                                                            type="radio"
                                                            name={
                                                                "finish-" +
                                                                task.id
                                                            }
                                                            checked={
                                                                security[
                                                                    task.id
                                                                ] === "unused"
                                                            }
                                                            onChange={() =>
                                                                setSecurity({
                                                                    ...security,
                                                                    [task.id]:
                                                                        "unused",
                                                                })
                                                            }
                                                        />
                                                        This debugging method
                                                        was not used
                                                    </label>
                                                )}
                                                <label>
                                                    <input
                                                        type="radio"
                                                        name={
                                                            "finish-" + task.id
                                                        }
                                                        checked={
                                                            security[
                                                                task.id
                                                            ] === "help"
                                                        }
                                                        onChange={() =>
                                                            setSecurity({
                                                                ...security,
                                                                [task.id]:
                                                                    "help",
                                                            })
                                                        }
                                                    />
                                                    I need help
                                                </label>
                                            </fieldset>
                                            {security[task.id] !== "done" &&
                                                security[task.id] !==
                                                    "unused" &&
                                                fieldError(
                                                    "Complete this instruction or save your choices and return when you can finish it.",
                                                )}{" "}
                                            {security[task.id] === "help" && (
                                                <p className="status-warning">
                                                    Leave this item unfinished
                                                    and use the help prompt
                                                    below. You can save your
                                                    draft and return later; the
                                                    manager will not claim this
                                                    check passed.
                                                </p>
                                            )}
                                        </>
                                    )}
                                </li>
                            ))}
                        </ol>
                        <p>
                            Your confirmations describe what you observed. Only
                            real checks can establish the device’s connection
                            and security state.
                        </p>
                    </>
                );
            case "review-import":
                return null;
        }
    }

    const helpPrompt = buildSetupHelpPrompt(stepId, {
        "Connection method": method,
        "TV model": target?.model ?? "[add model]",
        "Prepared items": preparation.join(", ") || "Not confirmed",
        "Proposed disabled features":
            [
                ...disabledFeatures.map((item) => item.name),
                ...appChanges.map(
                    (app) =>
                        `${appChoices[app.id] ? "Enable" : "Disable"} ${app.name}`,
                ),
            ].join(", ") || "None",
        Mode: mode,
        "Skipped steps": skipped.join(", ") || "None",
        "Installation stage": installed
            ? opened
                ? "Added and temporarily opened in the demonstration"
                : "Added, not opened yet"
            : "Not installed",
        "Control results": applicableControlTasks
            .map(
                (task) =>
                    task.title + ": " + (answers[task.id] ?? "Not checked"),
            )
            .join("\n"),
        "Home choice": homeChoice,
        "Excluded checks": excludedChecks.map((task) => task.title + ": intentionally disabled in Demo, not Passed").join("\n") || "None. Proposed or unverified disables do not exclude checks.",
        "Current issue": reason || "No blocking issue reported for this step.",
        "Chosen wallpaper count": String(wallpaperIds.length),
        "Image import results": library.notice || "No import error reported.",
        "Compatibility evidence":
            "No live compatibility inspection has been performed.",
        "Recovery record": recoveryReady
            ? "Reviewed in the demonstration; no actual backup files were created."
            : "Not prepared.",
        "Unfinished final instructions": finishTasks
            .filter(
                (task) =>
                    task.id !== "reconnect" &&
                    security[task.id] !== "done" &&
                    security[task.id] !== "unused",
            )
            .map((task) => task.title)
            .join(", "),
    });

    return (
        <div className="page-shell wizard-page">
            <aside className="step-rail" aria-label="Setup progress">
                <h2>Set up a new TV</h2>
                <ol className="step-list">
                    {SETUP_STEPS.map((step, index) => (
                        <li
                            key={step.id}
                            className={
                                step.id === stepId
                                    ? "step-active"
                                    : skipped.includes(step.id)
                                      ? "step-skipped"
                                      : index < currentIndex
                                        ? "step-completed"
                                        : ""
                            }
                        >
                            <button
                                type="button"
                                disabled={
                                    resumePrompt || complete || !mayVisit(index)
                                }
                                onClick={() => move(step.id)}
                                aria-current={
                                    step.id === stepId ? "step" : undefined
                                }
                            >
                                <span className="step-number">
                                    {step.number}
                                </span>
                                <span className="step-label">
                                    {step.label}
                                    {skipped.includes(step.id) && (
                                        <small>Skipped - not verified</small>
                                    )}
                                </span>
                            </button>
                        </li>
                    ))}
                </ol>
                <div className="existing-route">
                    <p>Already configured?</p>
                    <button className="button-link" onClick={onOpenDevices}>
                        Go to My devices
                    </button>
                </div>
            </aside>
            <main className="main-panel wizard-main">
                <header className="wizard-heading" tabIndex={-1}>
                    <p className="step-count">
                        {resumePrompt
                            ? "Saved setup"
                            : `Step ${currentIndex + 1} of ${SETUP_STEPS.length}`}
                    </p>
                    <h1>
                        {resumePrompt
                            ? "Return to your saved setup"
                            : complete
                              ? "Setup review complete"
                              : copy.title}
                    </h1>
                    <p>
                        {resumePrompt
                            ? "Your setup choices have been saved. You will need to repeat the connection checks before continuing."
                            : complete
                              ? "Your choices were reviewed. No TV operations were performed."
                              : copy.description}
                    </p>
                </header>
                {resumePrompt ? (
                    <section className="wizard-content">
                        <h2>Setup may have been interrupted</h2>
                        <p>
                            A draft was saved at{" "}
                            <strong>
                                {saved
                                    ? setupCopy[saved.stepId].title
                                    : copy.title}
                            </strong>
                            . You can restore the choices, but connection
                            checks, backups, installation status and TV
                            confirmations must be established again.
                        </p>
                        <p>
                            Real operation recovery requires a saved operation
                            history and inspection of the same TV. This build
                            cannot establish whether a real TV action completed
                            during a power outage.
                        </p>
                        <div className="wizard-inline-actions">
                            <button
                                className="button button-primary"
                                onClick={resume}
                            >
                                Restore choices and recheck
                            </button>
                            <button className="button" onClick={startOver}>
                                Discard this draft and start over
                            </button>
                        </div>
                    </section>
                ) : complete ? (
                    <section className="wizard-content">
                        <Suspense fallback={
                            <div className="completion-scene" aria-hidden="true">
                                <img className="completion-scene-fallback" src="/wallpapers/coastal-train.jpg" alt="" />
                            </div>
                        }>
                            <CompletionScene active={active} />
                        </Suspense>
                        <h2>Your decisions have been reviewed</h2>
                        <p>
                            The complete manager would save the verified result
                            for {displayName}, with access to supported undo
                            actions and recovery files. This build has not
                            installed software, disabled services, copied images
                            or changed the TV’s Home screen.
                        </p>
                        <div className="wizard-inline-actions">
                            <button className="button" onClick={onOpenDevices}>
                                Go to My devices
                            </button>
                            <button
                                className="button button-outline"
                                onClick={startOver}
                            >
                                Set up another TV
                            </button>
                        </div>
                    </section>
                ) : (
                    <>
                        <div
                            className={
                                "wizard-content wizard-content-" + stepId
                            }
                        >
                            {resumeNote && (
                                <p className="resume-note" role="status">
                                    {resumeNote}
                                </p>
                            )}
                            {!storageOk && (
                                <p className="status-warning" role="status">
                                    This browser could not save the draft. Keep
                                    this tab open; choices may be lost when it
                                    closes.
                                </p>
                            )}
                            {showErrors &&
                                reason &&
                                ![
                                    "prepare-tv",
                                    "functionality",
                                    "finish-securely",
                                ].includes(stepId) &&
                                fieldError(reason)}
                            {renderContent()}
                            {stepId !== "computer-readiness" && stepId !== "appearance" &&
                                !(
                                    stepId === "connect-identify" && deviceId
                                ) && (
                                    <div id="preparation-help">
                                        <AIHelp
                                            key={stepId}
                                            prompt={helpPrompt}
                                        />
                                    </div>
                                )}
                        </div>
                        <footer className="page-footer wizard-footer">
                            <div>
                                {currentIndex > 0 && (
                                    <button
                                        className="button button-link"
                                        onClick={() =>
                                            move(
                                                SETUP_STEPS[currentIndex - 1]
                                                    .id,
                                            )
                                        }
                                    >
                                        <Icon name="arrow-left" size={18} />
                                        Back
                                    </button>
                                )}
                                <button
                                    className="button button-link save-exit"
                                    onClick={() => {
                                        const savedOk = writeDraft();
                                        setStorageOk(savedOk);
                                        if (!savedOk) {
                                            notify("Your choices could not be saved. Keep this page open and check your browser storage settings.", "error");
                                            return;
                                        }
                                        setSaved(readSetupDraft());
                                        setResumePrompt(true);
                                        onExit();
                                    }}
                                >
                                    Save choices and exit
                                </button>
                            </div>
                            <div className="wizard-footer-actions">
                                {reason && (
                                    <p
                                        className="continue-reason"
                                        role="status"
                                    >
                                        {reason}
                                    </p>
                                )}
                                <button
                                    className="button button-primary"
                                    onClick={continueSetup}
                                >
                                    {stepId === "optional-debloat"
                                        ? changeCount
                                            ? `Review ${changeCount} change${changeCount === 1 ? "" : "s"}`
                                            : "Keep everything and continue"
                                        : stepId === "personalize"
                                          ? "Review & sync wallpapers"
                                        : stepId === "install-launcher"
                                          ? "Continue to check your TV controls"
                                        : stepId === "finish-securely"
                                          ? "Finish"
                                          : stepId === "functionality" &&
                                              homeChoice !== home
                                            ? "Review Home-screen change"
                                            : "Continue"}
                                    <Icon name="arrow-right" size={18} />
                                </button>
                            </div>
                        </footer>
                        {stepId === "personalize" && <div className="wizard-inline-actions"><button className="button button-link" onClick={() => { setSkipped((previous) => previous.filter((id) => id !== "personalize")); next(); }}>Continue without changing wallpapers</button><p className="diagnostic-note">No new sync job will start. Any job already running continues with its previously reviewed collection.</p></div>}
                        {canDevelop && (
                            <div className="development-skip">
                                <button
                                    className="button button-link"
                                    onClick={() => {
                                        setSkipped((previous) => [
                                            ...new Set([...previous, stepId]),
                                        ]);
                                        if (
                                            currentIndex ===
                                            SETUP_STEPS.length - 1
                                        ) {
                                            setComplete(true);
                                        } else next();
                                    }}
                                >
                                    Skip this step for local development
                                </button>
                                <p>
                                    Marked Skipped, never Passed. This does not
                                    authorize TV operations or save a completed
                                    setup.
                                </p>
                            </div>
                        )}
                    </>
                )}
                {toast && <Toast key={toast.id} message={toast.message} kind={toast.kind} onDismiss={() => setToast(null)} />}
            </main>
            <dialog
                ref={reviewDialog}
                className="library-dialog wizard-review-dialog"
                aria-labelledby="setup-review-title"
                onClose={() => setReview(null)}
            >
                <div className="library-dialog-heading">
                    <h2 id="setup-review-title">
                        {review === "features"
                            ? "Review proposed app and feature changes"
                            : "Review your Home-screen choice"}
                    </h2>
                    <button
                        className="library-icon-button"
                        aria-label="Close review"
                        onClick={() => setReview(null)}
                    >
                        <Icon name="close" />
                    </button>
                </div>
                {review === "features" ? (
                    <>
                        <p>
                            Review these draft feature and individual app
                            choices. Only unchecked optional categories are
                            proposed for disabling; an individual app can also
                            be proposed for re-enabling. All other features and
                            required components stay enabled. Nothing is
                            uninstalled.
                        </p>
                        <ul>
                            {disabledFeatures.map((item) => (
                                <li key={item.id}>
                                    <strong>{item.name}</strong>
                                    <p>{item.consequence}</p>
                                </li>
                            ))}
                            {appChanges.map((app) => (
                                <li key={app.id}>
                                    <strong>
                                        {appChoices[app.id]
                                            ? "Enable"
                                            : "Disable"}{" "}
                                        {app.name}
                                    </strong>
                                    <p>
                                        Fictional package: {app.id}. This
                                        changes a draft only.
                                    </p>
                                </li>
                            ))}
                        </ul>
                        <p>
                            In the complete manager, this must name the verified
                            packages for this TV and provide a supported way to
                            re-enable changed services. This demonstration
                            changes choices only.
                        </p>
                        <button
                            className="button button-primary"
                            disabled={!demo}
                            onClick={() => {
                                if (!demo) return;
                                setAppliedDisabledFeatures(disabledFeatures.map((item) => item.id));
                                setAnswers({});
                                next();
                            }}
                        >
                            Confirm choices and continue
                        </button>
                    </>
                ) : (
                    <>
                        <p>
                            {homeChoice === "new"
                                ? "Pressing Home will use the new screen. The original Home application must remain installed and enabled so it can be selected again."
                                : "Pressing Home will use your original screen again. The new application can remain installed."}
                        </p>
                        <p>
                            The complete manager must save and verify the
                            previous Home choice before applying this change.
                            The demonstration does not alter your TV.
                        </p>
                        <button
                            className={homeChoice === "original" ? "button button-recovery" : "button button-primary"}
                            disabled={!demo}
                            onClick={() => {
                                if (!demo) return;
                                setHome(homeChoice);
                                next();
                            }}
                        >
                            Confirm Home choice and continue
                        </button>
                    </>
                )}
                <button className="button" onClick={() => setReview(null)}>
                    Go back and edit
                </button>
            </dialog>
        </div>
    );
}
