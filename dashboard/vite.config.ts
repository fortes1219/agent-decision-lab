import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import ui from '@nuxt/ui/vite';

const TESTS = fileURLToPath(new URL('./tests/', import.meta.url)).replaceAll('\\', '/');

/**
 * Fails the production build when anything under tests/ is bundled, so test data can never ship
 * as if it were results (spec 5.5).
 */
function refuseTestModules(): Plugin {
  return {
    name: 'refuse-test-modules',
    apply: 'build',
    load(id) {
      if (id.replaceAll('\\', '/').startsWith(TESTS)) {
        this.error(`the production build imports a test file: ${id}`);
      }
      return null;
    }
  };
}

export default defineConfig({
  plugins: [
    vue(),
    ui({
      ui: {
        colors: { primary: 'brand', neutral: 'slate' },
        // Overlay content has no z-index of its own, so the sticky question bars (z-10) and the top
        // bar (z-50) covered open menus. Every overlay sits above both.
        popover: { slots: { content: 'z-60' } },
        select: { slots: { content: 'z-60' } },
        selectMenu: { slots: { content: 'z-60' } },
        inputMenu: { slots: { content: 'z-60' } },
        dropdownMenu: { slots: { content: 'z-60' } },
        tooltip: { slots: { content: 'z-60' } },
        slideover: { slots: { overlay: 'z-60', content: 'z-60' } },
        modal: { slots: { overlay: 'z-60', content: 'z-60' } }
      },
      // Every icon the page names is built into it. Nuxt UI still asks the Iconify API for an icon
      // that is not, so the scan also reads .ts files, where icon names in lookup tables live.
      icon: {
        clientBundle: {
          scan: {
            globInclude: ['**/*.{vue,ts}']
          }
        }
      }
    }),
    refuseTestModules()
  ],
  // In development the gateway runs beside the page (gateway/config.example.json listens on 8080).
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8080',
      '/invite': 'http://127.0.0.1:8080'
    }
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});
