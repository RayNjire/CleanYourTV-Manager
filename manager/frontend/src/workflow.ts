import { controlTasks } from "./setupContent.ts";

export type SetupRoute = "new" | "existing";

// Only confirmed changes exclude checks; a proposed disable is not evidence.
export function getApplicableControlTasks(
    confirmedDisabled: readonly string[],
) {
    return controlTasks.filter(
        (task) =>
            !("feature" in task) || !confirmedDisabled.includes(task.feature),
    );
}

export type SetupStepId =
    | "computer-readiness"
    | "prepare-tv"
    | "connect-identify"
    | "compatibility"
    | "backup-recovery"
    | "optional-debloat"
    | "install-launcher"
    | "functionality"
    | "personalize"
    | "appearance"
    | "review-import"
    | "finish-securely";

export interface SetupStep {
    id: SetupStepId;
    number: number;
    label: string;
}

export const DEVICE_STAGES = [
    "Check computer",
    "Connect and verify",
    "Your current TV setup",
    "Manage TV",
] as const;

export const SETUP_STEPS: readonly SetupStep[] = [
    { id: "computer-readiness", number: 1, label: "Computer readiness" },
    { id: "prepare-tv", number: 2, label: "Prepare your TV" },
    { id: "connect-identify", number: 3, label: "Connect & identify" },
    { id: "compatibility", number: 4, label: "Compatibility" },
    { id: "backup-recovery", number: 5, label: "Backup & recovery" },
    { id: "optional-debloat", number: 6, label: "Optional debloat" },
    { id: "install-launcher", number: 7, label: "Install & try Home screen" },
    { id: "functionality", number: 8, label: "Check TV controls" },
    { id: "personalize", number: 9, label: "Choose wallpapers" },
    { id: "appearance", number: 10, label: "Home & screensaver" },
    { id: "finish-securely", number: 11, label: "Finish securely" },
];

const EXISTING_STEPS: readonly SetupStep[] = [
    ...SETUP_STEPS.slice(0, 4),
    { id: "review-import", number: 5, label: "Review & import" },
    { id: "finish-securely", number: 6, label: "Finish securely" },
];

export function getSetupSteps(route: SetupRoute): readonly SetupStep[] {
    return route === "existing" ? EXISTING_STEPS : SETUP_STEPS;
}

export function advanceStep(
    route: SetupRoute,
    current: SetupStepId,
): SetupStepId {
    const steps = getSetupSteps(route);
    const index = steps.findIndex((step) => step.id === current);
    return steps[Math.min(index + 1, steps.length - 1)].id;
}

export function previousStep(
    route: SetupRoute,
    current: SetupStepId,
): SetupStepId {
    const steps = getSetupSteps(route);
    const index = steps.findIndex((step) => step.id === current);
    return steps[Math.max(index - 1, 0)].id;
}
