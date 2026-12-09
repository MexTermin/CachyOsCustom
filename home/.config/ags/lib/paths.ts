import GLib from "gi://GLib?version=2.0"

const HOME = GLib.get_home_dir()
const PICTURES = `${HOME}/Pictures`

/** Carpetas y archivos que usan los componentes (datos del usuario, no van al repo). */
export const PATHS = {
    wallpapers: `${PICTURES}/Wallpapers`,
    images: `${PICTURES}/Images`,
    hyprpaperConfig: `${GLib.get_user_config_dir()}/hypr/hyprpaper.conf`,
    // imagen original y modo de ajuste elegidos, y las imágenes ya preparadas para cada monitor
    wallpaperState: `${GLib.get_user_state_dir()}/ags/wallpaper.json`,
    renderedWallpapers: `${GLib.get_user_state_dir()}/ags/wallpapers`,
    applicationDirs: ["/usr/share/applications", `${GLib.get_user_data_dir()}/applications`],
    recentApps: `${GLib.get_user_cache_dir()}/ags/recent-apps.json`,
    // fijadas = preferencia del usuario: en state (no en cache) para que no se pierdan al limpiar la caché
    pinnedApps: `${GLib.get_user_state_dir()}/ags/pinned-apps.json`,
    // tema de colores elegido con el botón de la barra
    theme: `${GLib.get_user_state_dir()}/ags/theme.json`,
    pinnedClips: `${GLib.get_user_cache_dir()}/cliphist/pinned.json`,
    // tasas de cambio que descarga `qalc -e` (sin este archivo usa las que trae el paquete, que envejecen)
    exchangeRates: `${GLib.get_user_data_dir()}/qalculate/rates.json`,
} as const
