import { useState } from "react";
import { useDevelopment } from "./DevelopmentContext";
import { Icon } from "./Icons";

export const exampleApps = [
    {
        id: "example.recommendations",
        name: "Manufacturer recommendations",
        enabled: true,
        protected: false,
    },
    {
        id: "example.reporting",
        name: "Usage reporting",
        enabled: true,
        protected: false,
    },
    {
        id: "example.optional",
        name: "Previously disabled optional app",
        enabled: false,
        protected: false,
    },
    {
        id: "example.home",
        name: "Original Home screen",
        enabled: true,
        protected: true,
    },
    {
        id: "example.settings",
        name: "TV Settings",
        enabled: true,
        protected: true,
    },
    {
        id: "example.keyboard",
        name: "On-screen keyboard",
        enabled: true,
        protected: true,
    },
];

export function AppInventory({
    choices,
    onChange,
}: {
    choices: Record<string, boolean>;
    onChange: (choices: Record<string, boolean>) => void;
}) {
    const { mode } = useDevelopment();
    const [search, setSearch] = useState("");
    return (
        <section className="app-inventory">
            <h2>Review individual apps</h2>
            <p>
                The manager will read the apps installed on the selected TV,
                including disabled apps. Disable keeps an app installed so a
                supported Enable action can reverse the change. Essential and
                unknown system components must remain protected; uninstalling
                apps is not offered.
            </p>
            {mode !== "demo" ? (
                <p className="diagnostic-note">
                    No TV app inventory has been read. The package adapter and
                    recovery records are not implemented, so Disable and Enable
                    are unavailable.
                </p>
            ) : (
                <>
                    <p>
                        Fictional app inventory. The buttons below edit a draft
                        only; they do not change a TV.
                    </p>
                    <label>
                        Filter the loaded app list
                        <input
                            type="search"
                            value={search}
                            placeholder="Find an app in this list"
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <div className="package-list">
                        {exampleApps
                            .filter((app) =>
                                `${app.name} ${app.id}`
                                    .toLowerCase()
                                    .includes(search.toLowerCase()),
                            )
                            .map((app) => {
                                const enabled = choices[app.id] ?? app.enabled;
                                return (
                                    <div className="package-row" key={app.id}>
                                        <div>
                                            <h3>{app.name}</h3>
                                            <code>{app.id}</code>
                                            <p>
                                                Example current state:{" "}
                                                {app.enabled
                                                    ? "Enabled"
                                                    : "Disabled"}
                                                {enabled !== app.enabled
                                                    ? ` · Draft: ${enabled ? "Enable" : "Disable"}`
                                                    : ""}
                                            </p>
                                        </div>
                                        <label
                                            className={
                                                "package-keep" +
                                                (!app.enabled
                                                    ? " recovery-option"
                                                    : "")
                                            }
                                        >
                                            <input
                                                type="checkbox"
                                                checked={enabled}
                                                disabled={app.protected}
                                                onChange={(event) =>
                                                    onChange({
                                                        ...choices,
                                                        [app.id]:
                                                            event.target
                                                                .checked,
                                                    })
                                                }
                                            />
                                            {app.protected
                                                ? "Essential · always enabled"
                                                : !app.enabled
                                                  ? "Re-enable this app"
                                                  : "Keep enabled"}
                                        </label>
                                    </div>
                                );
                            })}
                    </div>
                    {!exampleApps.some((app) =>
                        `${app.name} ${app.id}`
                            .toLowerCase()
                            .includes(search.toLowerCase()),
                    ) && <p role="status">No apps match this search.</p>}
                    <p>
                        Checked apps will stay enabled or be re-enabled.
                        Unchecked optional apps will be disabled after review.
                        Essential apps stay enabled.
                    </p>
                    {Object.keys(choices).length > 0 && (
                        <button
                            className="button button-recovery"
                            onClick={() => onChange({})}
                        >
                            <Icon name="undo" size={17} />
                            Reset app choices
                        </button>
                    )}
                </>
            )}
        </section>
    );
}
