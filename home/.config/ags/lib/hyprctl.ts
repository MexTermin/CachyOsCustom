import { readCommand, spawn } from "./process"

/** Salida JSON de `hyprctl <args> -j`, o null si falla. */
export function hyprctlJson<T = any>(...args: string[]): T | null {
    try {
        const output = readCommand(["hyprctl", ...args, "-j"]).trim()
        return output ? JSON.parse(output) : null
    } catch (_) {
        return null
    }
}

/** Ejecuta un dispatcher de Hyprland (sintaxis Lua de 0.57, p. ej. `hl.dsp.window.close()`). */
export function hyprDispatch(expression: string): void {
    spawn(["hyprctl", "dispatch", expression])
}

export function listMonitorNames(): string[] {
    return (hyprctlJson<{ name: string }[]>("monitors") ?? []).map((monitor) => monitor.name)
}
