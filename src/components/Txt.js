import { h } from 'vue'
import { message } from '../text/index.js'
// A sentence from the text files, with its highlights in place.
// k: its key. v: its values, by name. tags: what each <name> in it is, by name: { is: the element (a span unless it says otherwise), and its attributes }.
// A slot named after a value stands in for it, where the value is more than text.
const TAGS = {
  b: { is: 'b' },
  nb: { is: 'b', class: 'nb' }, // not broken over two lines
  no: { class: 'no' }, // a wrong answer
  miss: { is: 'b', class: 'miss' },
  keep: { class: 'keep' },
}
export default function Txt({ k, v = {}, tags = {} }, { slots }) {
  const draw = parts => parts.map(p => {
    if (typeof p === 'string') return p
    if (p.value) return slots[p.value] ? slots[p.value]() : String(v[p.value] ?? '')
    const { is = 'span', ...attrs } = tags[p.tag] ?? TAGS[p.tag]
    return h(is, attrs, draw(p.parts))
  })
  return draw(message(k, v))
}
Txt.props = ['k', 'v', 'tags']
