import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// The page's title and description come from the text files too: {{ name }} in index.html is that entry of site.json.
const text = {
  name: 'text',
  transformIndexHtml: html => {
    const site = JSON.parse(readFileSync(new URL('./src/text/en/site.json', import.meta.url), 'utf8'))
    return html.replace(/\{\{ (\w+) \}\}/g, (_, k) => site[k])
  },
}

export default defineConfig({
  base: './',
  plugins: [vue(), text],
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
})
