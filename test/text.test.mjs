// Checks the text files: no text is left in the code, every text the code asks for exists, and none is left over.
import { readdirSync, readFileSync } from 'node:fs'
import { parse as sfc } from '@vue/compiler-sfc'
import { parse, isPlural } from '../src/text/message.js'

const at = p => new URL('../src/' + p, import.meta.url)
const read = p => readFileSync(at(p), 'utf8')
const problems = []

// every text, by key: 'lamport.sign.take' -> 'The signer takes ...'
const texts = new Map()
const walk = (x, key) => {
  if (typeof x === 'string' || isPlural(x)) texts.set(key, x)
  else for (const [k, y] of Object.entries(x)) walk(y, `${key}.${k}`)
}
for (const f of readdirSync(at('text/en'))) walk(JSON.parse(read('text/en/' + f)), f.replace('.json', ''))

// the files the site is made of, found by following the imports
const files = new Map()
const visit = p => {
  if (files.has(p)) return
  files.set(p, read(p))
  for (const [, to] of files.get(p).matchAll(/(?:from|import) '(\.[^']+\.(?:js|vue))'/g)) visit(new URL(to, 'file:///' + p).pathname.slice(1))
}
visit('main.js')

const used = new Set()
const use = (key, where) => {
  // a key put together in the code, `site.pages.${id}`, stands for everything it can become
  const as = new RegExp('^' + key.replace(/\./g, '\\.').replace(/\$\{.*?\}/g, '[^.]+') + '(\\.|$)')
  const hits = [...texts.keys()].filter(k => as.test(k))
  if (!hits.length) problems.push(`${where}: no text for "${key}"`)
  hits.forEach(k => used.add(k))
}
const pages = new Set([...texts.keys()].map(k => k.split('.')[0]))
const TAGS = [...read('components/Txt.js').match(/const TAGS = \{\n(.*?)\n\}/s)[1].matchAll(/^ +(\w+):/gm)].map(m => m[1])
const NAMES = /^(H|L|R|sha|jaonoctus)$/ // formulas, and a name

for (const [p, src] of files) {
  if (p.startsWith('text/')) continue
  for (const [, , key] of src.replace(/ from '[^']*'/g, '').matchAll(/(['"`])([a-z]\w*(?:\.(?:\w|\$\{.*?\})+)+)\1/g)) if (pages.has(key.split('.')[0])) use(key, p)
  if (!p.endsWith('.vue')) continue
  const stray = (text, node) => {
    for (const w of text.match(/[A-Za-z]{2,}|\b[A-Z]\b/g) ?? []) if (!NAMES.test(w)) return problems.push(`${p}:${node.loc.start.line}: text in the template: "${text.trim()}"`)
  }
  // a sentence gets every value and every highlight that stands in it
  const sentence = node => {
    const prop = name => node.props.find(a => a.name === name || a.arg?.content === name)
    const code = name => prop(name)?.exp?.content ?? ''
    const tags = code('tags').includes('...') ? src : code('tags'), slots = node.children.flatMap(c => c.props ?? []).map(a => a.arg?.content)
    for (const key of prop('k').value ? [prop('k').value.content] : code('k').match(/(?<=')\w+\.[\w.]+(?=')/g)) {
      const check = parts => parts.forEach(q => {
        if (q.value && !slots.includes(q.value) && !new RegExp(`\\b${q.value}\\b`).test(code('v'))) problems.push(`${p}:${node.loc.start.line}: {${q.value}} of "${key}" is not filled in`)
        if (q.tag && !TAGS.includes(q.tag) && !new RegExp(`\\b${q.tag}:`).test(tags)) problems.push(`${p}:${node.loc.start.line}: <${q.tag}> of "${key}" has no look`)
        if (q.tag) check(q.parts)
      })
      const x = texts.get(key); if (x) (isPlural(x) ? Object.values(x) : [x]).forEach(s => check(parse(s)))
    }
  }
  const look = node => {
    if (node.type === 2) stray(node.content, node)
    if (node.type === 1) for (const a of node.props) if (a.type === 6 && /^(title|alt|placeholder|hello|label|aria-label|aria-description)$/.test(a.name) && a.value) stray(a.value.content, a)
    if (node.type === 1 && node.tag === 'Txt') sentence(node)
    node.children?.forEach(look)
  }
  if (src.includes('<Txt') && !src.includes('import Txt from')) problems.push(`${p}: Txt is not imported`)
  look(sfc(src).descriptor.template.ast)
}
// sentences in the code: two words or more in quotes, with a capital first or a full stop last
for (const [p, src] of files) if (!p.startsWith('text/')) for (const [i, line] of src.split('\n').entries()) {
  const code = line.replace(/(^|\s)\/\/.*$/, '')
  for (const [, , s] of code.matchAll(/(['"`])((?:(?!\1).)*)\1/g)) if (/^[A-Z][a-z']* [a-z]+( [a-z]|[.!?]?$)/.test(s) || /^\w+( [\w,']+)+[.!?]$/.test(s)) problems.push(`${p}:${i + 1}: text in the code: "${s}"`)
}
readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\{\{ (\w+) \}\}/g, (_, k) => use('site.' + k, 'index.html'))
for (const k of texts.keys()) if (!used.has(k)) problems.push(`"${k}" is not used`)

// highlights are closed
for (const [k, x] of texts) for (const s of typeof x === 'string' ? [x] : Object.values(x)) {
  const open = parts => parts.some(q => (typeof q === 'string' ? /<\/?\w+>|\{|\}/.test(q) : q.tag && open(q.parts)))
  if (open(parse(s))) problems.push(`"${k}" has an open highlight or value: ${s}`)
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log(`text: ${texts.size} texts, all in their files and all used`)
