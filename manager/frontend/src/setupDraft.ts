import { SETUP_STEPS } from "./workflow.ts";
import type { SetupStepId } from "./workflow.ts";
import { optionalFeatures } from "./setupContent.ts";

const draftKey = "cytv-setup-draft-v1";
export const SETUP_WALLPAPER_TARGET = "setup-draft";
export type SetupDraft = {
    stepId: SetupStepId;
    nickname: string;
    deviceId: string;
    controlMethod: "remote" | "phone" | "other";
    connectionMethod: "network" | "usb";
    preparation: string[];
    keptFeatures: string[];
    wallpaperIds: string[];
    updatedAt: string;
};

function stringList(value: unknown, max = 100): string[] {
    return Array.isArray(value)
        ? [
              ...new Set(
                  value.filter(
                      (item): item is string =>
                          typeof item === "string" && item.length <= 150,
                  ),
              ),
          ].slice(0, max)
        : [];
}

export function readSetupDraft(): SetupDraft | null {
    try {
        const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null");
        if (
            !saved ||
            !SETUP_STEPS.some((step) => step.id === saved.stepId) ||
            typeof saved.updatedAt !== "string"
        )
            return null;
        return {
            stepId: saved.stepId,
            nickname:
                typeof saved.nickname === "string"
                    ? saved.nickname.slice(0, 80)
                    : "",
            deviceId: [
                "sample-living-room",
                "sample-bedroom",
                "demo-manual-tv",
            ].includes(saved.deviceId)
                ? saved.deviceId
                : "",
            controlMethod:
                saved.controlMethod === "phone" ||
                saved.controlMethod === "other"
                    ? saved.controlMethod
                    : "remote",
            connectionMethod:
                saved.connectionMethod === "usb" ? "usb" : "network",
            preparation: stringList(saved.preparation, 3).filter((id) =>
                ["power", "control", "connection"].includes(id),
            ),
            keptFeatures: Array.isArray(saved.keptFeatures)
                ? [
                      ...new Set([
                          ...stringList(saved.keptFeatures, 7).filter((id) =>
                              optionalFeatures.some((item) => item.id === id),
                          ),
                          ...optionalFeatures
                              .filter((item) => item.required)
                              .map((item) => item.id),
                      ]),
                  ]
                : optionalFeatures.map((item) => item.id),
            wallpaperIds: stringList(saved.wallpaperIds),
            updatedAt: saved.updatedAt,
        };
    } catch {
        return null;
    }
}

export function saveSetupDraft(draft: SetupDraft): boolean {
    // Save choices, never connection credentials, applied-operation claims or image bytes.
    try {
        localStorage.setItem(draftKey, JSON.stringify(draft));
        return true;
    } catch {
        return false;
    }
}

export function clearSetupDraft(): void {
    try {
        localStorage.removeItem(draftKey);
    } catch {
        /* The active session can still start over. */
    }
}
