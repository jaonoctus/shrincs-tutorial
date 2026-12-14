import { reactive } from 'vue'
// Debug mode (called expert in the code): steps can be clicked to skip to them or to play them again, and the left and
// right arrow keys move through a page one animation at a time. It only exists while the site runs on this machine
// (the dev server, or any build opened on localhost): there its switch is on the page, off until it is turned on, and
// what it is set to is remembered in this browser. Anywhere else it is off and there is no switch.
const local = import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const stored = (() => { try { return localStorage.getItem('expert') } catch { return null } })()
export const expert = reactive({ on: local && stored === '1', shown: local })
const save = () => { try { localStorage.setItem('expert', expert.on ? '1' : '0') } catch {} }
export function flipExpert() { expert.on = !expert.on; save() }

// How the animations are being run right now.
//   fast  every wait is over at once and the character says nothing: used to jump ahead, and to play a step again up to a point
//   pass  how many stops (places where a step waits for the reader) are still gone through without waiting
//   go    lets the step go on from the stop it is waiting at, or null
//   chain when the step that is being cut short ends without waiting anywhere, the next one starts by itself
export const nav = { fast: false, pass: 0, go: null, chain: false }
export const pages = new Set() // every page's steps (see useSteps); the one on screen is the one whose list is in the document
export const current = () => [...pages].find(p => p.pipe.value?.isConnected)
