import { defineConfig } from 'vite';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  root: 'e2e',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'e2e/index.html'),
      },
    },
  },
});
