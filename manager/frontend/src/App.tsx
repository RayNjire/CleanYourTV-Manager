import { useEffect, useRef, useState } from "react";
import { Icon } from "./components/Icons";
import { MyDevices, SAMPLE_DEVICES } from "./pages/MyDevices";
import { SetupWizard } from "./pages/SetupWizard";
import { WallpaperLibrary } from "./pages/WallpaperLibrary";
import { Welcome } from "./pages/Welcome";
import { Acknowledgements } from "./pages/Acknowledgements";
import { ThemeControl } from "./components/ThemeControl";
import { WallpaperLibraryProvider } from "./components/WallpaperLibraryContext";
import {
    DevelopmentProvider,
    useDevelopment,
} from "./components/DevelopmentContext";
import { SyncProvider, useSync } from "./components/SyncContext";
import { SyncStatus } from "./components/SyncStatus";
import type { SampleDevice } from "./pages/MyDevices";

type Screen = "welcome" | "devices" | "setup" | "library" | "acknowledgements";
const navigation: { id: Screen; label: string }[] = [
    { id: "devices", label: "My devices" },
    { id: "setup", label: "Set up a new TV" },
    { id: "library", label: "Wallpaper library" },
];
const readScreen = (): Screen =>
    ["welcome", "devices", "setup", "library", "acknowledgements"].includes(
        location.hash.slice(1),
    )
        ? (location.hash.slice(1) as Screen)
        : "welcome";

function readNicknames(): Record<string, string> {
    try {
        const parsed = JSON.parse(
            localStorage.getItem("cytv-device-nicknames") ?? "{}",
        );
        return parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (Object.fromEntries(
                  Object.entries(parsed).filter(
                      ([id, name]) =>
                          [
                              ...SAMPLE_DEVICES.map((device) => device.id),
                              "demo-manual-tv",
                          ].includes(id) &&
                          typeof name === "string" &&
                          name.length <= 80,
                  ),
              ) as Record<string, string>)
            : {};
    } catch {
        return {};
    }
}

function ManagerApp() {
    const { mode } = useDevelopment();
    const sync = useSync();
    const [devices, setDevices] = useState<SampleDevice[]>(() => {
        if (mode !== "demo") return [];
        const nicknames = readNicknames();
        const initial = SAMPLE_DEVICES.map((device) => ({
            ...device,
            name: nicknames[device.id] || device.reportedName,
        }));
        if (Object.hasOwn(nicknames, "demo-manual-tv"))
            initial.push({
                id: "demo-manual-tv",
                name: nicknames["demo-manual-tv"] || "Android TV",
                reportedName: "Android TV (demonstration)",
                model: "Android TV · demonstration identity",
            });
        return initial;
    });
    const [screen, setScreen] = useState<Screen>(readScreen);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [libraryView, setLibraryView] = useState<"all" | "on-tv">("all");
    const [menuOpen, setMenuOpen] = useState(false);
    const content = useRef<HTMLDivElement>(null);
    const initialScreen = useRef(true);
    const selectedDevice = devices.find((device) => device.id === selectedId);

    function saveDevice(device: SampleDevice) {
        setDevices((previous) =>
            previous.some((item) => item.id === device.id)
                ? previous.map((item) =>
                      item.id === device.id ? device : item,
                  )
                : [...previous, device],
        );
        try {
            localStorage.setItem(
                "cytv-device-nicknames",
                JSON.stringify({
                    ...readNicknames(),
                    [device.id]:
                        device.name === device.reportedName ? "" : device.name,
                }),
            );
            return true;
        } catch {
            return false;
        }
    }
    function renameDevice(id: string, nickname: string) {
        const device = devices.find((item) => item.id === id);
        if (!device) return "Choose a device first.";
        return saveDevice({
            ...device,
            name: nickname.trim().slice(0, 80) || device.reportedName,
        })
            ? "Nickname saved in this browser."
            : "Nickname changed for this tab; this browser could not save it.";
    }

    useEffect(() => {
        const onHashChange = () => setScreen(readScreen());
        addEventListener("hashchange", onHashChange);
        return () => removeEventListener("hashchange", onHashChange);
    }, []);

    useEffect(() => {
        setMenuOpen(false);
        if (initialScreen.current) {
            initialScreen.current = false;
            return;
        }
        content.current?.focus({ preventScroll: true });
        scrollTo({ top: 0 });
    }, [screen]);

    useEffect(() => {
        if (!menuOpen) return;
        function dismiss(event: PointerEvent) {
            if (
                !(event.target as Element).closest(
                    ".app-navigation,.mobile-nav-toggle",
                )
            )
                setMenuOpen(false);
        }
        function escape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setMenuOpen(false);
                document
                    .querySelector<HTMLButtonElement>(".mobile-nav-toggle")
                    ?.focus();
            }
        }
        document.addEventListener("pointerdown", dismiss);
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("pointerdown", dismiss);
            document.removeEventListener("keydown", escape);
        };
    }, [menuOpen]);

    function navigate(next: Screen) {
        setMenuOpen(false);
        if (next === "library") setLibraryView("all");
        location.hash = next;
        setScreen(next);
    }

    return (
        <>
            <a
                className="skip-link"
                href="#page-content"
                onClick={(event) => {
                    event.preventDefault();
                    content.current?.focus();
                }}
            >
                Skip to content
            </a>
            <header
                className={`app-header${screen === "welcome" ? " app-header--welcome" : ""}`}
            >
                <button
                    className="brand"
                    onClick={() => navigate("welcome")}
                    aria-label="Clean Your TV Manager home"
                >
                    <Icon name="tv" size={44} />
                    <span>Clean Your TV Manager</span>
                </button>
                {screen !== "welcome" && (
                    <>
                        <button
                            type="button"
                            className="mobile-nav-toggle"
                            aria-label="Page navigation"
                            aria-expanded={menuOpen}
                            aria-controls="main-navigation"
                            onClick={() => setMenuOpen(!menuOpen)}
                        >
                            <Icon name="menu" size={24} />
                        </button>
                        <nav
                            id="main-navigation"
                            className={`app-navigation${menuOpen ? " is-open" : ""}`}
                            aria-label="Main navigation"
                        >
                            {navigation.map((item) => (
                                <a
                                    key={item.id}
                                    href={`#${item.id}`}
                                    onClick={() => {
                                        setMenuOpen(false);
                                        if (item.id === "library")
                                            setLibraryView("all");
                                    }}
                                    aria-current={
                                        screen === item.id ? "page" : undefined
                                    }
                                >
                                    {item.label}
                                </a>
                            ))}
                        </nav>
                    </>
                )}
                <ThemeControl
                    onAcknowledgements={() => navigate("acknowledgements")}
                />
            </header>
            {mode === "demo" && (
                <div className="preview-notice" role="note">
                    Demo mode · Fictional TV results. No TV is contacted or
                    changed.
                </div>
            )}
            <div
                id="page-content"
                ref={content}
                tabIndex={-1}
                className={
                    "app-content" + (sync.jobs.length ? " has-sync" : "")
                }
            >
                <div hidden={screen !== "welcome"}>
                    <Welcome
                        onNavigate={navigate}
                        active={screen === "welcome"}
                    />
                </div>
                <div hidden={screen !== "acknowledgements"}>
                    <Acknowledgements onBack={() => navigate("welcome")} />
                </div>
                <div hidden={screen !== "devices"} className="devices-page">
                    <MyDevices
                        devices={devices}
                        onRename={renameDevice}
                        active={screen === "devices"}
                        selectedId={selectedId}
                        onSelect={setSelectedId}
                        onSetup={() => navigate("setup")}
                    />
                </div>
                <div hidden={screen !== "setup"}>
                    <SetupWizard
                        devices={devices}
                        active={screen === "setup"}
                        onSaveDevice={(device) => {
                            saveDevice(device);
                            setSelectedId(device.id);
                        }}
                        onOpenDevices={() => navigate("devices")}
                        onExit={() => navigate("welcome")}
                    />
                </div>
                <div hidden={screen !== "library"}>
                    <WallpaperLibrary
                        active={screen === "library"}
                        openingView={libraryView}
                        deviceId={selectedId}
                        deviceName={selectedDevice?.name}
                        onOpenDevices={() => navigate("devices")}
                    />
                </div>
            </div>
            <SyncStatus />
        </>
    );
}

export function App() {
    return (
        <DevelopmentProvider>
            <WallpaperLibraryProvider>
                <ModeApp />
            </WallpaperLibraryProvider>
        </DevelopmentProvider>
    );
}

function ModeApp() {
    const { mode } = useDevelopment();
    return (
        <SyncProvider key={mode}>
            <ManagerApp />
        </SyncProvider>
    );
}
