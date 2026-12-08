import { createState } from "ags"
import { hyprctlJson, hyprDispatch } from "../lib/hyprctl"
import { runEvery } from "../lib/process"

export interface WorkspaceStatus {
    id: number
    isActive: boolean
    isOccupied: boolean
}

const WORKSPACE_COUNT = 10
const REFRESH_INTERVAL_MS = 500

export const [workspaces, setWorkspaces] = createState<WorkspaceStatus[]>([])

function readWorkspaceStatus(): WorkspaceStatus[] | null {
    const existing = hyprctlJson<{ id: number }[]>("workspaces")
    const monitors = hyprctlJson<{ focused: boolean; activeWorkspace: { id: number } }[]>("monitors")
    if (!existing || !monitors) return null
    const occupiedIds = new Set(existing.map((workspace) => workspace.id))
    const activeId = monitors.find((monitor) => monitor.focused)?.activeWorkspace.id ?? 0
    return Array.from({ length: WORKSPACE_COUNT }, (_, i) => ({
        id: i + 1,
        isActive: i + 1 === activeId,
        isOccupied: occupiedIds.has(i + 1),
    }))
}

export function focusWorkspace(id: number): void {
    hyprDispatch(`hl.dsp.focus({workspace=${id}})`)
}

export function startHyprlandService(): void {
    runEvery(REFRESH_INTERVAL_MS, () => {
        const status = readWorkspaceStatus()
        if (status) setWorkspaces(status)
    })
}
