export type ManagerMode = "real" | "demo";

export function isLocalDevelopment(
    development: boolean,
    hostname: string,
): boolean {
    return (
        development &&
        ["127.0.0.1", "localhost", "cleanyourtv-manager.test"].includes(
            hostname,
        )
    );
}
