import Gio from "gi://Gio?version=2.0"
import GLib from "gi://GLib?version=2.0"

const SILENT = Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE

/** Lanza un comando sin esperar ni leer su salida. */
export function spawn(argv: string[]): void {
    try {
        Gio.Subprocess.new(argv, SILENT)
    } catch (_) {}
}

/** Ejecuta un comando, espera a que termine y devuelve su stdout ("" si falla). */
export function readCommand(argv: string[]): string {
    try {
        const proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE)
        const [, stdout] = proc.communicate_utf8(null, null)
        return stdout ?? ""
    } catch (_) {
        return ""
    }
}

/** Como readCommand, pero devuelve stdout en bytes (para datos binarios como imágenes). */
export function readCommandBytes(argv: string[]): Uint8Array | null {
    try {
        const proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE)
        const [, stdout] = proc.communicate(null, null)
        return stdout?.toArray() ?? null
    } catch (_) {
        return null
    }
}

/** Ejecuta un comando pasándole `input` por stdin y espera a que termine. */
export function writeToCommand(argv: string[], input: string | Uint8Array): void {
    try {
        const proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDIN_PIPE | SILENT)
        const bytes = GLib.Bytes.new(typeof input === "string" ? new TextEncoder().encode(input) : input)
        const stdin = proc.get_stdin_pipe()
        stdin?.write_bytes(bytes, null)
        stdin?.close(null)
        proc.wait(null)
    } catch (_) {}
}

/** Ejecuta `callback` una vez, pasados `delayMs` milisegundos. */
export function runAfter(delayMs: number, callback: () => void): void {
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
        callback()
        return GLib.SOURCE_REMOVE
    })
}

/** Ejecuta `callback` ahora y luego cada `intervalMs` milisegundos. Devuelve el id del temporizador. */
export function runEvery(intervalMs: number, callback: () => void): number {
    callback()
    return GLib.timeout_add(GLib.PRIORITY_DEFAULT, intervalMs, () => {
        callback()
        return GLib.SOURCE_CONTINUE
    })
}
