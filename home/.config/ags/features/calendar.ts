import Gtk from "gi://Gtk?version=3.0"
import GLib from "gi://GLib?version=2.0"
import { defineModal } from "../ui/modal"
import { addClasses, createGhostButton } from "../ui/widgets"

const WEEKDAY_NAMES = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"]
const DAYS_PER_WEEK = 7
const HEADER_ROW = 0
const WEEKDAY_ROW = 1
const FIRST_DAY_ROW = 2
// separación respecto a la barra (el calendario cuelga del reloj)
const MARGIN_BELOW_BAR = 26

interface ShownMonth {
    year: number
    month: number // 1-12
    selectedDay: number
}

function daysInMonth(year: number, month: number): number {
    return new Date(year, month, 0).getDate()
}

/** Columna (0 = lunes) del primer día del mes. */
function firstWeekdayColumn(year: number, month: number): number {
    return (new Date(year, month - 1, 1).getDay() + 6) % DAYS_PER_WEEK
}

function today(): ShownMonth {
    const now = GLib.DateTime.new_now_local()
    return { year: now.get_year(), month: now.get_month(), selectedDay: now.get_day_of_month() }
}

function isToday(year: number, month: number, day: number): boolean {
    const now = today()
    return now.year === year && now.month === month && now.selectedDay === day
}

function shiftMonth(shown: ShownMonth, delta: number): ShownMonth {
    const zeroBased = shown.year * 12 + (shown.month - 1) + delta
    return { year: Math.floor(zeroBased / 12), month: (zeroBased % 12) + 1, selectedDay: 1 }
}

function shiftYear(shown: ShownMonth, delta: number): ShownMonth {
    return { ...shown, year: shown.year + delta }
}

let shown = today()
let renderMonth: () => void = () => {}

function createWeekdayCell(name: string): Gtk.Widget {
    const label = new Gtk.Label({ visible: true, label: name, xalign: 0.5 })
    addClasses(label, "cal-day-name")
    const cell = new Gtk.EventBox({ visible: true })
    addClasses(cell, "cal-day-name-cell")
    cell.add(label)
    return cell
}

function createDayCell(day: number): Gtk.Widget {
    const label = new Gtk.Label({ visible: true, label: String(day), xalign: 0.5, yalign: 0.5 })
    addClasses(label, "cal-day")
    const button = new Gtk.Button({ visible: true, relief: Gtk.ReliefStyle.NONE })
    button.add(label)
    button.connect("clicked", () => {
        shown = { ...shown, selectedDay: day }
        renderMonth()
    })
    const cell = new Gtk.EventBox({ visible: true })
    addClasses(cell, "cal-cell")
    if (isToday(shown.year, shown.month, day)) addClasses(cell, "cal-today")
    if (day === shown.selectedDay) addClasses(cell, "cal-selected")
    cell.add(button)
    return cell
}

function createNavigationButton(label: string, navigate: () => ShownMonth): Gtk.Button {
    const button = createGhostButton({ label, className: "cal-nav-btn" })
    button.connect("clicked", () => {
        shown = navigate()
        renderMonth()
    })
    return button
}

function buildCalendar(): Gtk.Widget {
    const title = new Gtk.Label({ visible: true, xalign: 0.5 })
    addClasses(title, "cal-header-label")

    const header = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL, visible: true, hexpand: true })
    addClasses(header, "cal-header")
    header.pack_start(createNavigationButton("◂◂", () => shiftYear(shown, -1)), false, false, 0)
    header.pack_start(createNavigationButton("◂", () => shiftMonth(shown, -1)), false, false, 0)
    header.pack_start(title, true, true, 0)
    header.pack_start(createNavigationButton("▸", () => shiftMonth(shown, 1)), false, false, 0)
    header.pack_start(createNavigationButton("▸▸", () => shiftYear(shown, 1)), false, false, 0)

    const grid = new Gtk.Grid({ visible: true, row_homogeneous: true, column_homogeneous: true })
    grid.attach(header, 0, HEADER_ROW, DAYS_PER_WEEK, 1)
    let monthCells: Gtk.Widget[] = []

    function attachCell(cell: Gtk.Widget, column: number, row: number): void {
        grid.attach(cell, column, row, 1, 1)
        monthCells.push(cell)
    }

    renderMonth = () => {
        title.set_label(`${MONTH_NAMES[shown.month - 1]} ${shown.year}`)
        for (const cell of monthCells) grid.remove(cell)
        monthCells = []
        WEEKDAY_NAMES.forEach((name, column) => attachCell(createWeekdayCell(name), column, WEEKDAY_ROW))
        const firstColumn = firstWeekdayColumn(shown.year, shown.month)
        for (let day = 1; day <= daysInMonth(shown.year, shown.month); day++) {
            const position = firstColumn + day - 1
            attachCell(createDayCell(day), position % DAYS_PER_WEEK, FIRST_DAY_ROW + Math.floor(position / DAYS_PER_WEEK))
        }
        grid.show_all()
    }

    const container = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, border_width: 10 })
    addClasses(container, "modal-surface", "calendar-popup")
    container.pack_start(grid, true, true, 0)
    return container
}

const calendarModal = defineModal({
    name: "calendar",
    buildContent: buildCalendar,
    valign: Gtk.Align.START,
    marginTop: MARGIN_BELOW_BAR,
    onOpen: () => {
        shown = today()
        renderMonth()
    },
})

export const toggleCalendar = calendarModal.toggle
