import GLib from "gi://GLib?version=2.0"
import { ensureDirectory, listFilesByExtension, readJsonFile, readTextFile, writeJsonFile, writeTextFile } from "../../lib/files"
import { hyprctlJson } from "../../lib/hyprctl"
import { spawn } from "../../lib/process"
import { PATHS } from "../../lib/paths"

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"]
// hyprpaper puede tardar en aceptar pedidos al iniciar sesión: se reintenta unas veces.
const RESTORE_ATTEMPTS = 5
const RESTORE_RETRY_MS = 2000

/** Cómo se ajusta la imagen a la pantalla. */
export const FIT_MODES = [
    { mode: "cover", label: "Rellenar" }, // amplía y recorta lo que sobra
    { mode: "contain", label: "Ajustar" }, // imagen completa, con bordes negros si la proporción no coincide
    { mode: "fill", label: "Estirar" }, // deforma la imagen hasta el tamaño de la pantalla
    { mode: "tile", label: "Mosaico" }, // repite la imagen a su tamaño original
] as const
export type FitMode = (typeof FIT_MODES)[number]["mode"]
const DEFAULT_FIT_MODE: FitMode = "cover"

interface SavedWallpaper {
    path: string // imagen original elegida en el selector
    fitMode: FitMode
}

interface Monitor {
    name: string
    width: number
    height: number
}

/** Imágenes de la carpeta de wallpapers (solo el primer nivel). Crea la carpeta si no existe. */
export function listWallpapers(): string[] {
    ensureDirectory(PATHS.wallpapers)
    return listFilesByExtension(PATHS.wallpapers, IMAGE_EXTENSIONS)
}

// hyprpaper 0.8.5 ignora `fit_mode` (lo dibuja todo como cover: hyprpaper#327, fallo de hyprtoolkit).
// Por eso la imagen se prepara con ImageMagick al tamaño exacto de cada monitor y hyprpaper solo la muestra.
// ponytail: usa width/height de hyprctl tal cual; un monitor rotado (transform) necesitaría intercambiarlos.
function magickCommand(source: string, mode: FitMode, { width, height }: Monitor): string[] {
    const size = `${width}x${height}`
    switch (mode) {
        case "cover":
            return ["magick", source, "-auto-orient", "-resize", `${size}^`, "-gravity", "center", "-extent", size]
        case "contain":
            return ["magick", source, "-auto-orient", "-resize", size, "-background", "black", "-gravity", "center", "-extent", size]
        case "fill":
            return ["magick", source, "-auto-orient", "-resize", `${size}!`]
        case "tile":
            return ["magick", "-size", size, `tile:${source}`]
    }
}

/** Ruta de la imagen preparada: cambia con la imagen, el modo o la resolución, así hyprpaper no reusa la anterior. */
function renderedPath(saved: SavedWallpaper, monitor: Monitor): string {
    const key = `${saved.path}|${saved.fitMode}|${monitor.width}x${monitor.height}`
    const hash = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5, key, -1)
    return `${PATHS.renderedWallpapers}/${monitor.name}-${hash}.jpg`
}

// $1 = imagen preparada, $2 = monitor, $3 = hyprpaper.conf, resto = comando de magick sin la salida.
// Si mientras se prepara se eligió otra (ya no está en hyprpaper.conf), no la muestra. Al final borra
// las preparadas que ya no usa hyprpaper.conf (las .part en curso se comparan sin ese sufijo).
const RENDER_SCRIPT = `
out=$1 mon=$2 conf=$3; shift 3
if [ ! -f "$out" ]; then "$@" "$out.part.jpg" && mv "$out.part.jpg" "$out" || exit 1; fi
grep -qF "$out" "$conf" || exit 0
hyprctl hyprpaper wallpaper "$mon,$out"
for f in "\${out%/*}"/*; do grep -qF "\${f%.part.jpg}" "$conf" || rm -f "$f"; done
`

function applyWallpaper(saved: SavedWallpaper): void {
    ensureDirectory(PATHS.renderedWallpapers)
    const monitors = hyprctlJson<Monitor[]>("monitors") ?? []
    // hyprpaper.conf apunta a las imágenes preparadas: así hyprpaper las carga solo al iniciar sesión.
    // Se escribe antes de prepararlas porque RENDER_SCRIPT lo usa para saber cuál es la vigente.
    const blocks = monitors.map(
        (monitor) => `wallpaper {\n    monitor = ${monitor.name}\n    path = ${renderedPath(saved, monitor)}\n}\n`,
    )
    writeTextFile(PATHS.hyprpaperConfig, "splash = 0\n" + blocks.join(""))
    for (const monitor of monitors) {
        const out = renderedPath(saved, monitor)
        spawn(["sh", "-c", RENDER_SCRIPT, "sh", out, monitor.name, PATHS.hyprpaperConfig, ...magickCommand(saved.path, saved.fitMode, monitor)])
    }
}

function readSaved(): SavedWallpaper | null {
    const saved = readJsonFile<Partial<SavedWallpaper>>(PATHS.wallpaperState, {})
    // sin estado guardado (configs anteriores): la imagen original estaba directamente en hyprpaper.conf
    const path = saved.path ?? readTextFile(PATHS.hyprpaperConfig).match(/path\s*=\s*(.+)/m)?.[1].trim()
    if (!path) return null
    const fitMode = FIT_MODES.find((fit) => fit.mode === saved.fitMode)?.mode ?? DEFAULT_FIT_MODE
    return { path, fitMode }
}

function save(saved: SavedWallpaper): void {
    writeJsonFile(PATHS.wallpaperState, saved)
    applyWallpaper(saved)
}

export function readSavedFitMode(): FitMode {
    return readSaved()?.fitMode ?? DEFAULT_FIT_MODE
}

export function setWallpaper(path: string): void {
    save({ path, fitMode: readSavedFitMode() })
}

/** Cambia el ajuste del fondo actual y lo guarda para los próximos fondos. */
export function setFitMode(fitMode: FitMode): void {
    const saved = readSaved()
    if (saved) save({ ...saved, fitMode })
}

/** hyprpaper.conf ya apunta a las imágenes preparadas de cada monitor y existen: hyprpaper las cargó al arrancar. */
function isAlreadyApplied(saved: SavedWallpaper): boolean {
    const monitors = hyprctlJson<Monitor[]>("monitors") ?? []
    const conf = readTextFile(PATHS.hyprpaperConfig)
    return monitors.length > 0 && monitors.every((monitor) => {
        const out = renderedPath(saved, monitor)
        return conf.includes(out) && GLib.file_test(out, GLib.FileTest.EXISTS)
    })
}

/** Vuelve a aplicar el fondo guardado (al arrancar ags). Solo prepara la imagen si falta. */
export function restoreSavedWallpaper(): void {
    const saved = readSaved()
    if (!saved) return
    writeJsonFile(PATHS.wallpaperState, saved) // si venía de un hyprpaper.conf antiguo, que no se pierda la original
    // Cada `hyprctl hyprpaper wallpaper` recarga la imagen y deja ver un instante el fondo casi negro:
    // si hyprpaper ya la cargó solo, reaplicarla 5 veces se ve como 5 parpadeos al iniciar sesión.
    if (isAlreadyApplied(saved)) return
    let attempts = 0
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, RESTORE_RETRY_MS, () => {
        applyWallpaper(saved)
        return ++attempts < RESTORE_ATTEMPTS ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE
    })
}
