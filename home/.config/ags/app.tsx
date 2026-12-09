import App from "ags/gtk3/app"
import { startBarManager } from "./bar/bar-manager"
import { startHyprlandService } from "./services/hyprland"
import { startSystemService } from "./services/system"
import { startCloseButton } from "./features/close-button"
import { toggleLauncher } from "./features/launcher"
import { toggleCalendar } from "./features/calendar"
import { toggleClipboard } from "./features/clipboard"
import { togglePowerMenu } from "./features/powermenu"
import { toggleQuickBar } from "./features/quickbar"
import { restoreSavedWallpaper, toggleWallpaperPicker } from "./features/wallpaper"
import { cycleTheme, initialCss } from "./features/theme"

/** Pedidos de `ags request <nombre>` (atajos de hyprland.lua). */
const REQUESTS: Record<string, () => void> = {
    launcher: toggleLauncher,
    clipboard: toggleClipboard,
    calendar: toggleCalendar,
    powermenu: togglePowerMenu,
    wallpaper: toggleWallpaperPicker,
    quickbar: toggleQuickBar,
    theme: cycleTheme,
}

App.start({
    css: initialCss(),
    gtkTheme: "Adwaita-dark",
    iconTheme: "Adwaita",

    main() {
        startHyprlandService()
        startSystemService()
        startBarManager()
        startCloseButton()
        restoreSavedWallpaper()
    },

    requestHandler(argv: string[], respond: (response: string) => void) {
        const request = REQUESTS[argv[0]]
        if (!request) return respond(`unknown command: ${argv[0]}`)
        try {
            request()
            respond("ok")
        } catch (error) {
            respond(`error: ${error}`)
        }
    },
})
