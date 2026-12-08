import Gtk from "gi://Gtk?version=3.0"
import { createTabBar } from "../../ui/tab-bar"
import { addClasses, createEmptyState, createGhostButton, createScrollArea, createSearchEntry, removeAllChildren } from "../../ui/widgets"
import { EMOJI_CATEGORIES } from "./emoji-data"

function createEmojiButton(emoji: string, onPick: (emoji: string) => void): Gtk.Button {
    const label = new Gtk.Label({ visible: true, label: emoji })
    addClasses(label, "emoji-label")
    const button = createGhostButton({ className: "emoji-btn" })
    button.add(label)
    button.connect("clicked", () => onPick(emoji))
    return button
}

/** Emojis que coinciden con `text` (en el emoji o sus palabras clave) en todas las categorías, sin repetir. */
function searchEmojis(text: string): string[] {
    const found = new Set<string>()
    for (const category of EMOJI_CATEGORIES) {
        for (const [emoji, keywords] of category.items) {
            if (emoji.includes(text) || keywords.toLowerCase().includes(text)) found.add(emoji)
        }
    }
    return [...found]
}

/** Pestaña "Emoji": categorías en pestañas y búsqueda en todas. */
export function createEmojiPanel(onPick: (emoji: string) => void): Gtk.Widget {
    let activeCategory = 0
    const search = createSearchEntry("Buscar emoji...")
    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 4 })

    function renderEmojis(): void {
        removeAllChildren(content)
        const text = search.get_text().toLowerCase()
        const emojis = text ? searchEmojis(text) : EMOJI_CATEGORIES[activeCategory].items.map(([emoji]) => emoji)
        if (emojis.length === 0) {
            content.pack_start(createEmptyState("No matches"), true, true, 0)
        } else {
            const grid = new Gtk.FlowBox({ visible: true, homogeneous: true, min_children_per_line: 6, max_children_per_line: 8, selection_mode: Gtk.SelectionMode.NONE })
            addClasses(grid, "emoji-grid")
            for (const emoji of emojis) grid.add(createEmojiButton(emoji, onPick))
            content.pack_start(grid, false, false, 0)
        }
        content.show_all()
    }

    const tabs = createTabBar(EMOJI_CATEGORIES.map((category) => category.tab), (index) => {
        activeCategory = index
        renderEmojis()
    })
    tabs.select(0)
    search.connect("changed", renderEmojis)

    const panel = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 8 })
    panel.pack_start(search, false, false, 0)
    panel.pack_start(tabs.widget, false, false, 0)
    panel.pack_start(createScrollArea(content), true, true, 0)
    return panel
}
