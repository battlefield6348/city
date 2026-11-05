import { createApp } from 'vue';
import { createPinia } from 'pinia';

import App from './App.vue';
import router from './router';
import { installFileDropGuard } from './fileDropGuard';

const app = createApp(App);

app.use(createPinia());
app.use(router);

app.mount('#app');

// 檔案拖到不收檔案的地方時，不讓瀏覽器打開檔案、離開網站
installFileDropGuard();
