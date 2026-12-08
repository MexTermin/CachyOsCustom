import GioUnix from "gi://GioUnix?version=2.0"
import { listFilesByExtension } from "../../lib/files"
import { PATHS } from "../../lib/paths"

export interface AppEntry {
    desktopId: string
    name: string
    icon: string | null
}

function readDesktopFile(path: string): AppEntry | null {
    try {
        const desktop = GioUnix.DesktopAppInfo.new_from_filename(path)
        if (!desktop || desktop.get_is_hidden() || desktop.get_nodisplay()) return null
        return { desktopId: desktop.get_id() ?? "", name: desktop.get_display_name(), icon: desktop.get_icon()?.to_string() ?? null }
    } catch (_) {
        return null
    }
}

/** Apps visibles en el menú (archivos .desktop del sistema y del usuario), sin duplicados y en orden alfabético. */
export function loadInstalledApps(): AppEntry[] {
    const byId = new Map<string, AppEntry>()
    for (const dir of PATHS.applicationDirs) {
        for (const path of listFilesByExtension(dir, ["desktop"])) {
            const app = readDesktopFile(path)
            if (app && !byId.has(app.desktopId)) byId.set(app.desktopId, app)
        }
    }
    return [...byId.values()].sort(byName)
}

export function byName(a: AppEntry, b: AppEntry): number {
    return a.name.localeCompare(b.name)
}

export function launchApp(desktopId: string): void {
    try {
        GioUnix.DesktopAppInfo.new(desktopId)?.launch([], null)
    } catch (_) {}
}
