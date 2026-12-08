import Gio from "gi://Gio?version=2.0"
import GLib from "gi://GLib?version=2.0"

/** Contenido de un archivo de texto, sin espacios al final ("" si no existe o no se puede leer). */
export function readTextFile(path: string): string {
    try {
        const [ok, bytes] = GLib.file_get_contents(path)
        return ok ? new TextDecoder().decode(bytes).trim() : ""
    } catch (_) {
        return ""
    }
}

/** Escribe un archivo de texto creando las carpetas que falten. */
export function writeTextFile(path: string, content: string): void {
    try {
        GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o755)
        GLib.file_set_contents(path, content)
    } catch (_) {}
}

/** Lee un JSON; si no existe o es inválido devuelve `fallback`. */
export function readJsonFile<T>(path: string, fallback: T): T {
    try {
        const text = readTextFile(path)
        return text ? JSON.parse(text) : fallback
    } catch (_) {
        return fallback
    }
}

export function writeJsonFile(path: string, data: unknown): void {
    writeTextFile(path, JSON.stringify(data, null, 2))
}

export function ensureDirectory(path: string): void {
    GLib.mkdir_with_parents(path, 0o755)
}

/**
 * Rutas de los archivos de `dir` cuya extensión está en `extensions` (sin punto, en minúsculas),
 * ordenadas alfabéticamente. Con `recursive` también recorre las subcarpetas.
 */
export function listFilesByExtension(dir: string, extensions: string[], recursive = false): string[] {
    const found: string[] = []
    const pending = [Gio.File.new_for_path(dir)]
    while (pending.length) {
        const folder = pending.pop()!
        let enumerator: Gio.FileEnumerator
        try {
            enumerator = folder.enumerate_children("standard::name,standard::type", Gio.FileQueryInfoFlags.NONE, null)
        } catch (_) {
            continue
        }
        let info: Gio.FileInfo | null
        while ((info = enumerator.next_file(null))) {
            const child = folder.get_child(info.get_name())
            if (info.get_file_type() === Gio.FileType.DIRECTORY) {
                if (recursive) pending.push(child)
            } else if (extensions.includes(fileExtension(info.get_name()))) {
                found.push(child.get_path()!)
            }
        }
        enumerator.close(null)
    }
    return found.sort()
}

/** Antigüedad del archivo en milisegundos (Infinity si no existe). */
export function fileAgeMs(path: string): number {
    try {
        const info = Gio.File.new_for_path(path).query_info("time::modified", Gio.FileQueryInfoFlags.NONE, null)
        return Date.now() - info.get_modification_date_time()!.to_unix() * 1000
    } catch (_) {
        return Infinity
    }
}

export function fileExtension(name: string): string {
    return name.split(".").pop()?.toLowerCase() ?? ""
}

export function fileName(path: string): string {
    return path.split("/").pop() ?? path
}
