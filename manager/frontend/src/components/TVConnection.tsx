import { useState } from "react";
import { useDevelopment } from "./DevelopmentContext";
import { ConnectionChecks } from "./ConnectionChecks";
import type { SampleDevice } from "../pages/MyDevices";

export function TVConnection({
    active,
    method = "network",
    devices = [],
    onPick,
    onResult,
}: {
    active: boolean;
    method?: "network" | "usb";
    devices?: SampleDevice[];
    onPick?: (device: SampleDevice | null) => void;
    onResult: (passed: boolean) => void;
}) {
    const { mode } = useDevelopment();
    const [found, setFound] = useState(false);
    const [address, setAddress] = useState("");
    const [port, setPort] = useState("");
    const [chosen, setChosen] = useState(false);
    const [error, setError] = useState("");
    function edit() {
        setChosen(false);
        setError("");
        onPick?.(null);
        onResult(false);
    }
    function useDetails() {
        if (mode !== "demo") return;
        if (
            !address.trim() ||
            /[\s/\\]/.test(address.trim()) ||
            (method === "network" &&
                (!/^\d+$/.test(port) || +port < 1 || +port > 65535))
        ) {
            setError(
                method === "network"
                    ? "Enter the TV address without http:// and its connection port (a number from 1 to 65535)."
                    : "Enter the device identifier shown for your supported USB connection.",
            );
            return;
        }
        setError("");
        setChosen(true);
        onResult(false);
        if (mode === "demo")
            onPick?.({
                id: "demo-manual-tv",
                name: "Demo TV",
                reportedName: "Demo TV",
                model: "Fictional Android TV identity",
            });
    }
    return (
        <section className="tv-connection">
            <section className="debugging-guide">
                <h2>Enable the TV’s supported debugging connection</h2>
                <ol className="instruction-list">
                    <li>
                        On the TV, open Settings → About (sometimes under System
                        or Device preferences). Select the Android TV OS build
                        or Build entry repeatedly until Developer options are
                        enabled. Menu names differ by model.
                    </li>
                    <li>
                        Return to Settings → Developer options. Enable only the
                        Wireless debugging, Network debugging or supported USB
                        debugging method documented for your model. A regular TV
                        USB socket is not necessarily an ADB data connection.
                    </li>
                    <li>
                        For a network connection, put the TV and computer on the
                        same trusted network. In the TV’s debugging screen, find
                        its IP address and connection port. A temporary pairing
                        code and pairing port are different; pairing support
                        must be checked separately.
                    </li>
                    <li>
                        Keep the TV screen visible. Read any authorization
                        message and approve only your own computer. After
                        management, turn off the debugging access you enabled.
                    </li>
                </ol>
                <p>
                    These instructions apply to Android TV and Google TV. Tizen,
                    webOS, Roku and other TV systems do not run this launcher.
                    If your model has no supported debugging connection, stop
                    and check its documentation.
                </p>
            </section>
            <h2>
                {method === "network"
                    ? "Find the TV or enter its details"
                    : "Choose a supported USB connection"}
            </h2>
            <p>
                Discovery and manual entry use the same fields. Choosing a
                discovered TV fills them in; you can still correct them before
                checking the connection.
            </p>
            {mode !== "demo" && (
                <div className="diagnostic-guidance" role="status">
                    <strong>
                        TV connections are not available in this build
                    </strong>
                    <p>
                        The local service checks computer tools, but cannot
                        discover or connect to TVs yet. This is unfinished
                        manager functionality, not a TV error. The guide above
                        explains the details a future connection will need.
                        Local development offers Demo in Settings to explore the
                        remaining screens.
                    </p>
                </div>
            )}
            <button
                className="button button-outline"
                disabled={mode !== "demo"}
                onClick={() => setFound(true)}
            >
                {method === "network"
                    ? "Find nearby TVs"
                    : "Find connected TVs"}
            </button>
            {found && mode === "demo" && (
                    <div className="discovery-results">
                        <p>
                            Fictional discovery results. No network scan was
                            performed.
                        </p>
                        {devices.map((device, index) => (
                            <button
                                className="discovery-device"
                                key={device.id}
                                onClick={() => {
                                    setAddress(
                                        method === "network"
                                            ? `192.0.2.${index + 10}`
                                            : `demo-usb-${index + 1}`,
                                    );
                                    setPort("5555");
                                    setChosen(true);
                                    setError("");
                                    onPick?.(device);
                                    onResult(false);
                                }}
                            >
                                <strong>{device.reportedName}</strong>
                                <span>Use this example TV</span>
                            </button>
                        ))}
                    </div>
                )}
            <div className="wizard-fields">
                <label>
                    {method === "network"
                        ? "TV address"
                        : "USB device identifier"}
                    <input
                        value={address}
                        placeholder={
                            method === "network"
                                ? "For example, 192.168.1.50"
                                : "Device identifier from a supported USB connection"
                        }
                        spellCheck={false}
                        onChange={(event) => {
                            edit();
                            setAddress(event.target.value);
                        }}
                    />
                    <small>
                        {method === "network"
                            ? "The IP address identifies the TV on your network. Copy it from the TV’s network or debugging settings; do not enter a website address."
                            : "Use your TV model’s documented data connection."}
                    </small>
                </label>
                {method === "network" && (
                    <label>
                        Connection port
                        <input
                            value={port}
                            placeholder="For example, 5555 — use the port your TV shows"
                            inputMode="numeric"
                            onChange={(event) => {
                                edit();
                                setPort(event.target.value);
                            }}
                        />
                        <small>
                            Copy the connection port from the TV. Do not use a
                            temporary pairing port or assume every TV uses 5555.
                        </small>
                    </label>
                )}
                {error && (
                    <p className="inline-error" role="alert">
                        {error}
                    </p>
                )}
                <button
                    className="button"
                    disabled={mode !== "demo"}
                    onClick={useDetails}
                >
                    Use these connection details
                </button>
            </div>
            {chosen && (
                <ConnectionChecks
                    key={address + ":" + port}
                    active={active}
                    onResult={onResult}
                />
            )}
        </section>
    );
}
