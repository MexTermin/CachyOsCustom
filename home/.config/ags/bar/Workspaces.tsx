import { For, createComputed } from "ags"
import { workspaces, focusWorkspace, type WorkspaceStatus } from "../services/hyprland"

// El workspace 10 está en la tecla 0.
function workspaceLabel(id: number): string {
    return id === 10 ? "0" : String(id)
}

function workspaceClass(workspace: WorkspaceStatus): string {
    if (workspace.isActive) return "workspace-btn active"
    if (workspace.isOccupied) return "workspace-btn"
    return "workspace-btn empty"
}

export function Workspaces() {
    return (
        <box class="workspaces">
            <label class="separator" label="|" />
            <For each={workspaces}>
                {(workspace) => (
                    <button class={createComputed(() => workspaceClass(workspace))} onClicked={() => focusWorkspace(workspace.id)}>
                        <label label={workspaceLabel(workspace.id)} />
                    </button>
                )}
            </For>
            <label class="separator" label="|" />
        </box>
    )
}
