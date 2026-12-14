import { createApp } from 'vue'
import App from './App.vue'
import write from './write.js'
import './expert.js'
import './wake.js'
import './hbar.js'
import './style.css'

createApp(App).directive('write', write).mount('#app')
