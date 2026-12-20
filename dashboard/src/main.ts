import './assets/css/main.css';
import { createApp } from 'vue';
import ui from '@nuxt/ui/vue-plugin';
import { VueQueryPlugin } from '@tanstack/vue-query';
import { ScrollRestoration } from 'vue-router/experimental';
import App from './App.vue';
import router from './router';
import { queryClient } from '@/queries/query-client';
import { SCROLL_RESTORATION_OPTIONS } from '@/views/dashboard/composables/scrollRestoration';

// Each history entry keeps its own scroll position; the plugin goes before the router.
createApp(App)
  .use(ui)
  .use(VueQueryPlugin, { queryClient })
  .use(ScrollRestoration, { router, ...SCROLL_RESTORATION_OPTIONS })
  .use(router)
  .mount('#app');
