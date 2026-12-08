import { fileAgeMs } from "../../lib/files"
import { PATHS } from "../../lib/paths"
import { spawn } from "../../lib/process"

const MAX_AGE_MS = 24 * 60 * 60 * 1000

/**
 * Descarga tasas de cambio nuevas en segundo plano si las guardadas tienen más de un día.
 * qalc por sí solo no las actualiza en modo terminal: usaría las del paquete (de cuando se compiló).
 */
export function refreshExchangeRatesIfStale(): void {
    if (fileAgeMs(PATHS.exchangeRates) > MAX_AGE_MS) spawn(["qalc", "-e", "0"])
}
