import { readCommand } from "../../lib/process"

/** Interpreta lo escrito en la barra rápida: cálculo, URL o búsqueda web. */

export type QuickAction =
    | { kind: "calculation"; result: string }
    | { kind: "url"; url: string }
    | { kind: "search"; url: string; query: string }

const SEARCH_URL = "https://www.google.com/search?q="
const URL_WITH_SCHEME = /^[a-z][a-z\d+.-]*:\/\/\S+$/i
// dominio.tld[/ruta] o localhost[:puerto][/ruta], sin espacios
const BARE_URL = /^(localhost|[\w-]+(\.[\w-]+)*\.[a-z]{2,})(:\d+)?(\/\S*)?$/i

/*
 * qalc (libqalculate) interpreta CUALQUIER palabra como unidad o variable ("hola" → "10 B·m⁵"),
 * así que solo se le pasa lo que parece matemática: con algún número o constante y donde todas las
 * palabras son conocidas. Los códigos de moneda (3 letras) se aceptan solo en conversiones ("to"/"en").
 */
const MATH_WORDS = new Set((
    // funciones y constantes
    "sqrt cbrt root sin cos tan asin acos atan sinh cosh tanh log ln exp abs round floor ceil trunc " +
    "mod rem max min gcd lcm factorial pi e to of de en today now tomorrow yesterday " +
    // unidades frecuentes
    "km m cm mm um nm mi mile miles ft foot feet in inch inches yd yard yards " +
    "kg g mg t lb lbs pound pounds oz ounce ounces l ml liter liters litre litres gal gallon gallons " +
    "c f k celsius fahrenheit kelvin " +
    "ms s sec second seconds min minute minutes h hr hour hours d day days week weeks month months year years " +
    "mph kph kmh b kb mb gb tb pb kib mib gib tib bit bits byte bytes " +
    "w kw mw wh kwh hz khz mhz ghz v mv a ma j kj cal kcal pa kpa bar atm psi n deg rad"
).split(" "))
const CURRENCY_CODE = /^[a-z]{3}$/i
const CONVERSION = /\s(to|en)\s/i
const HAS_NUMBER_OR_CONSTANT = /\d|\bpi\b/i

function looksLikeMath(query: string): boolean {
    if (!HAS_NUMBER_OR_CONSTANT.test(query)) return false
    const isConversion = CONVERSION.test(query)
    const words = query.match(/\p{L}+/gu) ?? []
    return words.every((word) => MATH_WORDS.has(word.toLowerCase()) || (isConversion && CURRENCY_CODE.test(word)))
}

/** Adapta la escritura habitual a la sintaxis de qalc. */
function toQalcSyntax(query: string): string {
    return query
        .replace(/(\d),(\d)/g, "$1.$2")             // coma decimal: 1,5 → 1.5
        .replace(/\b([cf])\b/gi, (_, unit) => "°" + unit.toUpperCase())  // c/f = grados, no "velocidad de la luz"
        .replace(/\b([kmgtp])(i?)b\b/gi, (_, prefix, binary) => prefix.toUpperCase() + binary + "B")  // gb = gigabyte, no gramo·bit
        .replace(/%\s*(de|of)\s/gi, "% * ")          // 20% de 150 → 20% * 150
        .replace(/\s(en|to)\s+(?![+-])/gi, " to -")  // "en" = "to"; "-" = sin unidades mixtas (6.2 mi, no "6 mi + 376 yd")
}

const withoutSpaces = (text: string) => text.replace(/\s/g, "")

/** Resultado de un cálculo ("sqrt(16)", "10 km en mi", "100 usd to eur"); null si no lo es. */
export function calculate(query: string): string | null {
    if (!looksLikeMath(query)) return null
    const expression = toQalcSyntax(query)
    const result = readCommand(["qalc", "-t", expression]).trim().split("\n").pop() ?? ""
    // qalc devuelve la expresión tal cual si no puede resolverla ("1/0" → "1 / 0")
    if (!result || withoutSpaces(result) === withoutSpaces(expression)) return null
    return result
}

/** URL completa si el texto parece una dirección ("github.com", "localhost:3000/x", "https://…"). */
export function toUrl(text: string): string | null {
    if (URL_WITH_SCHEME.test(text)) return text
    if (!BARE_URL.test(text)) return null
    return (text.startsWith("localhost") ? "http://" : "https://") + text
}

export function interpretQuery(text: string): QuickAction | null {
    const query = text.trim()
    if (!query) return null
    const result = calculate(query)
    if (result !== null) return { kind: "calculation", result }
    const url = toUrl(query)
    if (url) return { kind: "url", url }
    return { kind: "search", query, url: SEARCH_URL + encodeURIComponent(query) }
}
