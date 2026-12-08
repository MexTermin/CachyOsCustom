import { Astal, Gdk } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"
import { toggleLauncher } from "../features/launcher"
import { toggleWallpaperPicker } from "../features/wallpaper"
import { togglePowerMenu } from "../features/powermenu"
import { Workspaces } from "./Workspaces"
import { Clock } from "./Clock"
import { SystemIndicators } from "./SystemIndicators"
import { makeTransparent } from "../ui/widgets"

/** Namespace de la capa de la barra: app.tsx lo usa para detectar si la barra sigue mapeada. */
export const BAR_NAMESPACE = "bar"

export function Bar(monitor: Gdk.Monitor) {
    return (
        <window
            name="bar"
            namespace={BAR_NAMESPACE}
            gdkmonitor={monitor}
            $={makeTransparent}
            anchor={Astal.WindowAnchor.TOP | Astal.WindowAnchor.LEFT | Astal.WindowAnchor.RIGHT}
            exclusivity={Astal.Exclusivity.EXCLUSIVE}>
            <centerbox class="bar">
                <box hexpand={true} halign={Gtk.Align.START}>
                    <button class="menu-btn" onClicked={toggleLauncher}>
                        <label label="Menu" />
                    </button>
                    <Workspaces />
                </box>
                <box>
                    <Clock />
                </box>
                <box hexpand={true} halign={Gtk.Align.END}>
                    <SystemIndicators />
                    <button class="sys-icon wallpaper" onClicked={toggleWallpaperPicker}>
                        <label label="󰋩" />
                    </button>
                    <button class="sys-icon power" onClicked={togglePowerMenu}>
                        <label label="⏻" />
                    </button>
                </box>
            </centerbox>
        </window>
    )
}
