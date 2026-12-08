import GLib from "gi://GLib?version=2.0"
import { createState, onCleanup } from "ags"
import { toggleCalendar } from "../features/calendar"

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"]

/** Ej.: "Tuesday 8 of December 2026  1:37 AM" */
function formatDateTime(now: GLib.DateTime): string {
    const hour12 = now.get_hour() % 12 || 12
    const minutes = String(now.get_minute()).padStart(2, "0")
    const period = now.get_hour() < 12 ? "AM" : "PM"
    const date = `${DAY_NAMES[now.get_day_of_week() % 7]} ${now.get_day_of_month()} of ${MONTH_NAMES[now.get_month() - 1]} ${now.get_year()}`
    return `${date}  ${hour12}:${minutes} ${period}`
}

export function Clock() {
    const [text, setText] = createState("")
    const update = () => {
        setText(formatDateTime(GLib.DateTime.new_now_local()))
        return GLib.SOURCE_CONTINUE
    }
    update()
    const timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, update)
    onCleanup(() => GLib.source_remove(timer))

    return (
        <button class="date-btn" onClicked={toggleCalendar}>
            <label class="date" label={text} />
        </button>
    )
}
