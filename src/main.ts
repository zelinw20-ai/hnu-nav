import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import 'element-plus/es/components/message/style/css'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.mount('#app')
