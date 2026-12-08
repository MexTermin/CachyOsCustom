import { createState } from "ags"
import { readJsonFile, writeJsonFile } from "../../lib/files"
import { PATHS } from "../../lib/paths"
import { byName, type AppEntry } from "./app-catalog"

const RECENT_LIMIT = 8

// {desktopId: último lanzamiento en ms}. Crece con cada app distinta lanzada (irrelevante a escala humana).
export const [lastLaunchTimes, setLastLaunchTimes] = createState<Record<string, number>>(readJsonFile(PATHS.recentApps, {}))
export const [pinnedAppIds, setPinnedAppIds] = createState<string[]>(readJsonFile(PATHS.pinnedApps, []))

export function recordLaunch(desktopId: string): void {
    const updated = { ...lastLaunchTimes(), [desktopId]: Date.now() }
    setLastLaunchTimes(updated)
    writeJsonFile(PATHS.recentApps, updated)
}

export function togglePinned(desktopId: string): void {
    const current = pinnedAppIds()
    const updated = current.includes(desktopId) ? current.filter((id) => id !== desktopId) : [...current, desktopId]
    setPinnedAppIds(updated)
    writeJsonFile(PATHS.pinnedApps, updated)
}

/** Sección de arriba del menú: fijadas y luego las últimas abiertas que no están fijadas, cada grupo en orden alfabético. */
export function selectPinnedAndRecent(apps: AppEntry[], pinned: Set<string>, launchTimes: Record<string, number>): AppEntry[] {
    const pinnedApps = apps.filter((app) => pinned.has(app.desktopId))
    const recentApps = apps
        .filter((app) => launchTimes[app.desktopId] && !pinned.has(app.desktopId))
        .sort((a, b) => launchTimes[b.desktopId] - launchTimes[a.desktopId])
        .slice(0, RECENT_LIMIT)
        .sort(byName)
    return [...pinnedApps, ...recentApps]
}
