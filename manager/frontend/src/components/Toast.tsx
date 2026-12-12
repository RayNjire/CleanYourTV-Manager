import { useEffect, useState } from "react";
import { Icon } from "./Icons";

type ToastKind = "warning" | "info" | "success" | "error";

export function Toast({ message, kind, onDismiss }: { message: string; kind: ToastKind; onDismiss: () => void }) {
    const [remaining, setRemaining] = useState(6000);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);

    useEffect(() => {
        if (hovered || focused) return;
        let last = performance.now();
        const timer = window.setInterval(() => {
            const now = performance.now();
            const elapsed = now - last;
            last = now;
            setRemaining((value) => Math.max(0, value - elapsed));
        }, 100);
        return () => clearInterval(timer);
    }, [hovered, focused]);
    useEffect(() => {
        if (remaining <= 0) onDismiss();
    }, [remaining, onDismiss]);

    return (
        <div className={`validation-toast toast-${kind}`} role={kind === "error" || kind === "warning" ? "alert" : "status"}
            onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(true); }} onPointerLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
            <Icon name={kind === "success" ? "check" : kind} size={22} />
            <p>{message}</p>
            <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss notification"><Icon name="close" size={18} /></button>
            <div className="toast-timer" aria-hidden="true"><span style={{ width: `${remaining / 60}%` }} /></div>
        </div>
    );
}
