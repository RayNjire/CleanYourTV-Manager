import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { isLocalDevelopment } from "../development";
import type { ManagerMode } from "../development";

const Context = createContext<{
    mode: ManagerMode;
    canDevelop: boolean;
    setMode: (mode: ManagerMode) => void;
}>({ mode: "real", canDevelop: false, setMode: () => {} });

export function DevelopmentProvider({ children }: { children: ReactNode }) {
    const canDevelop = isLocalDevelopment(
        import.meta.env.DEV,
        location.hostname,
    );
    const [mode, change] = useState<ManagerMode>("real");
    return (
        <Context.Provider
            value={{
                mode,
                canDevelop,
                setMode: (next) => {
                    if (canDevelop) change(next);
                },
            }}
        >
            {children}
        </Context.Provider>
    );
}

export function useDevelopment() {
    return useContext(Context);
}
