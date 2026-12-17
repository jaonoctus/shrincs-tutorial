// How a message in the text files is read. Two things can stand in it besides plain text:
//   {name}           a value or a piece of the page, filled in by the code
//   <name>...</name> words that are highlighted or pointed out, or a link; the code says what `name` looks like
// A message that depends on a number has one version per plural form: { "one": "{n} hash", "other": "{n} hashes" }, chosen by {n}.

// 'A <b>{n}</b>' -> ['A ', { tag: 'b', parts: [{ value: 'n' }] }]
export function parse(text) {
  const parts = []
  let at = 0
  for (const m of text.matchAll(/\{(\w+)\}|<(\w+)>(.*?)<\/\2>/gs)) {
    if (m.index > at) parts.push(text.slice(at, m.index))
    parts.push(m[1] ? { value: m[1] } : { tag: m[2], parts: parse(m[3]) })
    at = m.index + m[0].length
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

export const isPlural = x => typeof x?.other === 'string'
const number = n => (typeof n === 'number' ? n : Number(String(n).replace(/,/g, ''))) // '4,096' counts as 4096
export const plural = (forms, n, lang) => forms[new Intl.PluralRules(lang).select(number(n))] ?? forms.other

// The message as plain text, for labels, buttons and everything that is not a sentence with highlights.
export const plain = (parts, v) => parts.map(p => (typeof p === 'string' ? p : p.tag ? plain(p.parts, v) : String(v[p.value] ?? ''))).join('')
