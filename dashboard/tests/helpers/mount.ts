import { vi } from 'vitest';
import { createApp, h, type Component } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import ui from '@nuxt/ui/vue-plugin';
import UApp from '@nuxt/ui/components/App.vue';
import { VueQueryPlugin } from '@tanstack/vue-query';
import { ScrollRestoration } from 'vue-router/experimental';
import { createQueryClient } from '@/queries/query-client';
import { SCROLL_RESTORATION_OPTIONS } from '@/views/dashboard/composables/scrollRestoration';

/**
 * A test that mounts a whole screen: the analysis screen takes over a second in happy-dom, and with
 * every test file running at once its first tests passed five seconds.
 */
const SCREEN_TIMEOUT = 15_000;
vi.setConfig({ testTimeout: SCREEN_TIMEOUT });

/**
 * Mounts a page at an address with the plugins the page installs: Nuxt UI, a fresh query client,
 * scroll restoration and a router, under Nuxt UI's app as the real root is. Returns the host element and a cleanup.
 */
export async function mountPage(page: Component, path = '/') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: page }] });
  await router.push(path);
  await router.isReady();
  const host = document.body.appendChild(document.createElement('div'));
  const app = createApp({ render: () => h(UApp, null, { default: () => h(RouterView) }) });
  app
    .use(ui)
    .use(VueQueryPlugin, { queryClient: createQueryClient() })
    .use(ScrollRestoration, { router, ...SCROLL_RESTORATION_OPTIONS })
    .use(router)
    .mount(host);
  return {
    host,
    router,
    unmount: () => {
      app.unmount();
      host.remove();
    }
  };
}

/** The element with this `data-test`, or null. */
export const byTest = (root: ParentNode, name: string) => root.querySelector<HTMLElement>(`[data-test="${name}"]`);
