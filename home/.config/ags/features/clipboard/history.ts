import { readJsonFile, writeJsonFile } from "../../lib/files"
import { readCommand, readCommandBytes, writeToCommand } from "../../lib/process"
import { PATHS } from "../../lib/paths"

/**
 * Historial del portapapeles (cliphist) + elementos fijados.
 * Los fijados se guardan aparte con su contenido completo para sobrevivir a "Clear all".
 */

export interface ClipItem {
    /** id de cliphist; vacío si el fijado ya no está en el historial */
    id: string
    preview: string
    isPinned: boolean
    content?: string
}

interface PinnedClip {
    id: string
    preview: string
    content: string
}

// Versiones viejas guardaban el comando en vez del texto: esos fijados no se vuelven a insertar.
const LEGACY_CONTENT_MARKER = "cliphist decode"
const PREVIEW_KEY_LENGTH = 200

function cliphist(...args: string[]): string {
    return readCommand(["cliphist", ...args])
}

function readPinnedClips(): PinnedClip[] {
    return readJsonFile<PinnedClip[]>(PATHS.pinnedClips, [])
}

function savePinnedClips(clips: PinnedClip[]): void {
    writeJsonFile(PATHS.pinnedClips, clips)
}

/** Clave para reconocer un fijado sin id por su vista previa. */
function previewKey(preview: string): string {
    return preview.substring(0, PREVIEW_KEY_LENGTH)
}

function hasReusableContent(clip: PinnedClip): boolean {
    return !!clip.content && !clip.content.includes(LEGACY_CONTENT_MARKER)
}

/** Líneas "id\tpreview" de `cliphist list`, de la más nueva a la más vieja. */
function listHistoryEntries(): { id: string; preview: string }[] {
    return cliphist("list").trim().split("\n")
        .map((line) => [line.slice(0, line.indexOf("\t")), line.slice(line.indexOf("\t") + 1)])
        .filter(([id]) => id)
        .map(([id, preview]) => ({ id, preview }))
}

/** Guarda `content` en cliphist y devuelve su id nuevo. */
function storeInHistory(content: string): string {
    if (!content) return ""
    writeToCommand(["cliphist", "store"], content)
    return listHistoryEntries()[0]?.id ?? ""
}

export function decodeClip(id: string): string {
    return cliphist("decode", id)
}

/** Fijados primero (los fijados que ya no están en cliphist también), luego el resto del historial. */
export function loadClipHistory(): ClipItem[] {
    const pinned = readPinnedClips()
    const pinnedById = new Map(pinned.filter((clip) => clip.id).map((clip) => [clip.id, clip]))
    const pinnedItems: ClipItem[] = []
    const otherItems: ClipItem[] = []

    for (const { id, preview } of listHistoryEntries()) {
        const pinnedClip = pinnedById.get(id)
        if (pinnedClip) pinnedItems.unshift({ id, preview, isPinned: true, content: pinnedClip.content })
        else otherItems.push({ id, preview, isPinned: false })
    }

    const shownIds = new Set(pinnedItems.map((item) => item.id))
    for (const clip of pinned) {
        const isShown = clip.id
            ? shownIds.has(clip.id)
            : pinnedItems.some((item) => !item.id && previewKey(item.preview) === previewKey(clip.preview))
        if (!isShown) pinnedItems.unshift({ id: "", preview: clip.preview, isPinned: true, content: clip.content })
    }
    return [...pinnedItems, ...otherItems]
}

/** Texto a pegar: el del historial o, si el fijado ya no está en cliphist, el guardado al fijarlo. */
// cliphist muestra las imágenes como "[[ binary data 97 KiB png 1611x726 ]]"
const IMAGE_PREVIEW_PREFIX = "[[ binary data"

export function isImageClip(item: ClipItem): boolean {
    return Boolean(item.id) && item.preview.startsWith(IMAGE_PREVIEW_PREFIX)
}

/** Bytes de una imagen del historial (null si ya no está en cliphist). */
export function readClipImage(item: ClipItem): Uint8Array | null {
    return item.id ? readCommandBytes(["cliphist", "decode", item.id]) : null
}

export function readClipText(item: ClipItem): string {
    return item.id ? decodeClip(item.id) : item.content || item.preview
}

export function pinClip(item: ClipItem): void {
    const pinned = readPinnedClips()
    if (!item.id || pinned.some((clip) => clip.id === item.id)) return
    pinned.unshift({ id: item.id, preview: item.preview, content: decodeClip(item.id).trimEnd() || item.preview })
    savePinnedClips(pinned)
}

/** Quita el fijado y devuelve su contenido al historial normal. */
export function unpinClip(item: ClipItem): void {
    const pinned = readPinnedClips()
    const index = item.id
        ? pinned.findIndex((clip) => clip.id === item.id)
        : pinned.findIndex((clip) => previewKey(clip.preview) === previewKey(item.preview))
    if (index < 0) return
    const [removed] = pinned.splice(index, 1)
    savePinnedClips(pinned)
    if (hasReusableContent(removed)) storeInHistory(removed.content)
}

export function deleteClip(item: ClipItem): void {
    const content = item.id ? decodeClip(item.id).trimEnd() : item.preview
    if (content) cliphist("delete-query", content)
}

/** Borra el historial; los fijados se vuelven a guardar (con id nuevo) para que sigan disponibles. */
export function wipeHistory(): void {
    const pinned = readPinnedClips()
    cliphist("wipe")
    for (const clip of pinned) {
        if (hasReusableContent(clip)) clip.id = storeInHistory(clip.content) || clip.id
    }
    savePinnedClips(pinned)
}
