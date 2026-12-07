import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js';
import path from 'path';
import { fileURLToPath } from 'url';

import { STYLE_ID } from './src/app/standalone/styleId';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    cssInjectedByJsPlugin({ styleId: STYLE_ID }),
  ],
  resolve: {
    alias: {
      '@src': path.resolve(dirname, 'src'),
    },
  },
  // This bundle includes React and the Constructor JS client and runs straight in the browser,
  // where there's no `process`. Library mode leaves React's `process.env.NODE_ENV` checks in, and
  // the JS client checks `process.env.BUNDLED`, so replace them here.
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env': '{}',
  },
  build: {
    lib: {
      entry: path.resolve(dirname, 'src/standalone.tsx'),
      name: 'CioAgentOverview',
      fileName: () => 'constructorio-ui-agent-components.standalone.js',
      formats: ['umd'],
    },
    rollupOptions: {
      external: [],
      output: {
        globals: {},
      },
    },
    outDir: 'dist/standalone',
  },
});
