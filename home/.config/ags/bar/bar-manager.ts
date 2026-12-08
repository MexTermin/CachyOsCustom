import { Astal, Gdk } from "ags/gtk3"
import GLib from "gi://GLib?version=2.0"
import App from "ags/gtk3/app"
import { createRoot } from "ags"
import { hyprctlJson } from "../lib/hyprctl"
import { runEvery } from "../lib/process"
import { Bar, BAR_NAMESPACE } from "./Bar"

/**
 * Mantiene una barra por monitor: crea/quita barras cuando cambian los monitores y re-mapea
 * la barra si su capa se pierde tras apagar/encender un monitor (el Gdk.Monitor no cambia).
 */

const CHECK_INTERVAL_MS = 1000
// chequeos seguidos sin capa antes de re-mapear (evita falsos positivos al crearla)
const MISSING_CHECKS_BEFORE_REMAP = 3
const REMAP_DELAY_MS = 300

interface MonitorBar {
    monitorName: string
    window: Astal.Window
}

const bars = new Map<Gdk.Monitor, MonitorBar>()
const missingChecks = new Map<Gdk.Monitor, number>()

/** Nombre de Hyprland (p. ej. "eDP-1") del monitor de GDK, buscando por geometría. */
function findMonitorName(monitor: Gdk.Monitor): string | null {
    const area = monitor.get_geometry()
    const monitors = hyprctlJson<{ name: string; x: number; y: number; width: number; height: number }[]>("monitors") ?? []
    return monitors.find((m) => m.x === area.x && m.y === area.y && m.width === area.width && m.height === area.height)?.name ?? null
}

// createRoot: Bar() usa createComputed y necesita un contexto de seguimiento
// (sin él, crearla desde el temporizador lanza "out of tracking context").
function addBar(monitor: Gdk.Monitor): void {
    const monitorName = findMonitorName(monitor)
    if (!monitorName) return
    createRoot((dispose) => {
        const window = Bar(monitor) as Astal.Window
        window.connect("destroy", () => dispose())
        bars.set(monitor, { monitorName, window })
        App.add_window(window)
    })
}

function syncBarsWithMonitors(): void {
    const monitors = [...App.monitors]
    for (const [monitor, { window }] of bars) {
        if (monitors.includes(monitor)) continue
        window.destroy()
        bars.delete(monitor)
    }
    for (const monitor of monitors) if (!bars.has(monitor)) addBar(monitor)
}

/** Monitores (por nombre) en los que Hyprland tiene mapeada una capa de barra. */
function monitorsWithBarLayer(): Set<string> {
    const layers = hyprctlJson<Record<string, { levels: Record<string, { namespace: string }[]> }>>("layers") ?? {}
    const found = new Set<string>()
    for (const [monitorName, { levels }] of Object.entries(layers)) {
        if (Object.values(levels ?? {}).flat().some((layer) => layer.namespace === BAR_NAMESPACE)) found.add(monitorName)
    }
    return found
}

function remapLostBars(): void {
    const mapped = monitorsWithBarLayer()
    for (const [monitor, { monitorName, window }] of bars) {
        if (mapped.has(monitorName)) {
            missingChecks.delete(monitor)
            continue
        }
        const checks = (missingChecks.get(monitor) ?? 0) + 1
        missingChecks.set(monitor, checks)
        if (checks < MISSING_CHECKS_BEFORE_REMAP) continue
        missingChecks.delete(monitor)
        window.visible = false
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, REMAP_DELAY_MS, () => {
            window.visible = true
            return GLib.SOURCE_REMOVE
        })
    }
}

export function startBarManager(): void {
    App.connect("notify::monitors", syncBarsWithMonitors)
    // también por sondeo: `notify::monitors` no siempre salta al re-encender un monitor
    runEvery(CHECK_INTERVAL_MS, () => {
        syncBarsWithMonitors()
        remapLostBars()
    })
}
