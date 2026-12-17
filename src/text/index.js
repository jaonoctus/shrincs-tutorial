// All the text of the site is in the files of this folder: one folder per language, one file per page.
// See message.js for what can stand in a message besides plain text.
import { parse, isPlural, plural, plain } from './message.js'

const LANG = 'en'
const files = import.meta.glob('./en/*.json', { eager: true, import: 'default' })
const texts = Object.fromEntries(Object.entries(files).map(([path, x]) => [path.match(/(\w+)\.json$/)[1], x]))

// The entry of a key such as 'lamport.sign.take': the file, then the way down to the message.
function find(key) {
  const x = key.split('.').reduce((at, k) => at?.[k], texts)
  if (x === undefined) throw new Error(`No text for "${key}"`)
  return x
}
const parsed = new Map()
export function message(key, v = {}) {
  const x = find(key), text = isPlural(x) ? plural(x, v.n, LANG) : x
  if (!parsed.has(text)) parsed.set(text, parse(text))
  return parsed.get(text)
}

// The text of a key, with its values filled in. A list gives a list (the character's lines), a group gives a group (a step's title and button).
export function txt(key, v = {}) {
  const fill = (x, k) => (typeof x === 'string' || isPlural(x) ? plain(message(k, v), v)
    : Array.isArray(x) ? x.map((_, i) => fill(x[i], `${k}.${i}`))
    : Object.fromEntries(Object.entries(x).map(([n, y]) => [n, fill(y, `${k}.${n}`)])))
  return fill(find(key), key)
}
