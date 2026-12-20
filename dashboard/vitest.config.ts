import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

// The tests build components with the page's own Vite settings, Nuxt UI included, so a view renders
// in a test as it does in the page. Every mock starts each test empty, so no test sets up its own reset.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'happy-dom',
      mockReset: true
    }
  })
);
