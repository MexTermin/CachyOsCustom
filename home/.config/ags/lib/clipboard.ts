import GLib from "gi://GLib?version=2.0"
import { hyprctlJson } from "./hyprctl"
import { runAfter, spawn, writeToCommand } from "./process"

// En terminales pegar es Ctrl+Shift+V; en el resto, Ctrl+V.
const TERMINAL_CLASSES = new Set([
    "kitty", "alacritty", "foot", "footclient",
    "gnome-terminal-server", "tilix", "xfce4-terminal",
    "konsole", "wezterm", "ghostty", "rio", "warp",
    "org.wezfurlong.wezterm", "com.mitchellh.ghostty",
])

// El modal tarda un poco en cerrarse y devolver el foco a la ventana: se pega después.
const PASTE_DELAY_MS = 80
// wl-copy pierde el contenido cuando el modal muere; se vuelve a copiar tras pegar.
const RECOPY_DELAY_MS = 250

export function copyText(text: string): void {
    writeToCommand(["wl-copy"], text)
}

/** Copia una imagen (PNG, JPEG…); wl-copy detecta el tipo por el contenido. */
export function copyImage(bytes: Uint8Array): void {
    writeToCommand(["wl-copy"], bytes)
}

/**
 * Copia un archivo como referencia (text/uri-list), igual que al copiarlo en el gestor de archivos.
 * Así Slack, Discord o el navegador reciben el archivo completo; con `image/gif` crudo Chromium no pega
 * nada y un GIF pegado como imagen perdería la animación.
 */
export function copyFileReference(path: string): void {
    writeToCommand(["wl-copy", "--type", "text/uri-list"], GLib.filename_to_uri(path, null) + "\n")
}

function isTerminalFocused(): boolean {
    const activeWindow = hyprctlJson<{ class?: string }>("activewindow")
    return TERMINAL_CLASSES.has(activeWindow?.class ?? "")
}

function pressPasteShortcut(): void {
    spawn(isTerminalFocused()
        ? ["wtype", "-M", "ctrl", "-M", "shift", "-k", "v", "-m", "ctrl", "-m", "shift"]
        : ["wtype", "-M", "ctrl", "-k", "v", "-m", "ctrl"])
}

/** Copia con `copy` y pega en la ventana activa (llamar justo después de cerrar el modal). */
function copyAndPaste(copy: () => void): void {
    copy()
    runAfter(PASTE_DELAY_MS, pressPasteShortcut)
    runAfter(RECOPY_DELAY_MS, copy)
}

export const pasteText = (text: string) => copyAndPaste(() => copyText(text))
export const pasteImage = (bytes: Uint8Array) => copyAndPaste(() => copyImage(bytes))
export const pasteFile = (path: string) => copyAndPaste(() => copyFileReference(path))
