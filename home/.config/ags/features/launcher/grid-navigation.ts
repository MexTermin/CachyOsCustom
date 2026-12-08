import Gtk from "gi://Gtk?version=3.0"

/**
 * Navegación con teclado sobre varias grillas apiladas (p. ej. Recientes y Todas) como si fueran
 * una sola lista: índice global, flechas arriba/abajo cruzan de una grilla a otra manteniendo la columna.
 */
export class GridNavigator {
    private selected = -1

    constructor(private readonly grids: Gtk.FlowBox[], private readonly columns: number,
        private readonly onSelect: (child: Gtk.FlowBoxChild) => void) {}

    private gridSizes(): number[] {
        return this.grids.map((grid) => grid.get_children().length)
    }

    private children(): Gtk.FlowBoxChild[] {
        return this.grids.flatMap((grid) => grid.get_children() as Gtk.FlowBoxChild[])
    }

    /** [índice de grilla, posición dentro de ella] para un índice global. */
    private locate(index: number): [number, number] {
        const sizes = this.gridSizes()
        let gridIndex = 0
        while (index >= sizes[gridIndex]) index -= sizes[gridIndex++]
        return [gridIndex, index]
    }

    private firstIndexOf(gridIndex: number): number {
        return this.gridSizes().slice(0, gridIndex).reduce((sum, size) => sum + size, 0)
    }

    get count(): number {
        return this.children().length
    }

    reset(): void {
        this.selected = -1
        for (const grid of this.grids) grid.unselect_all()
    }

    select(index: number): void {
        const children = this.children()
        if (children.length === 0) return this.reset()
        this.selected = Math.max(0, Math.min(index, children.length - 1))
        const [gridIndex] = this.locate(this.selected)
        for (const grid of this.grids) grid.unselect_all()
        this.grids[gridIndex].select_child(children[this.selected])
        this.grids[gridIndex].grab_focus()
        this.onSelect(children[this.selected])
    }

    selectedChild(): Gtk.FlowBoxChild | null {
        return this.children()[this.selected] ?? null
    }

    moveHorizontally(step: 1 | -1): void {
        this.select(this.selected < 0 ? 0 : this.selected + step)
    }

    moveVertically(step: 1 | -1): void {
        if (this.selected < 0) return this.select(0)
        this.select(this.rowTarget(step))
    }

    private rowTarget(step: 1 | -1): number {
        const sizes = this.gridSizes()
        const [gridIndex, position] = this.locate(this.selected)
        const column = position % this.columns
        const target = position + step * this.columns
        if (target >= 0 && target < sizes[gridIndex]) return this.selected + step * this.columns

        // fuera de esta grilla: saltar a la siguiente/anterior que tenga elementos, misma columna
        for (let next = gridIndex + step; next >= 0 && next < sizes.length; next += step) {
            if (sizes[next] === 0) continue
            const lastRowStart = Math.floor((sizes[next] - 1) / this.columns) * this.columns
            const positionInNext = step > 0 ? column : lastRowStart + column
            return this.firstIndexOf(next) + Math.min(positionInNext, sizes[next] - 1)
        }
        return this.selected
    }
}
