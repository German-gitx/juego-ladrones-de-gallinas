import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(__dirname),
  publicDir: path.resolve(__dirname, '../../assets'),
  resolve: {
    alias: {
      '@chicken-heist/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      '@chicken-heist/game-config': path.resolve(__dirname, '../../packages/game-config/src/index.ts'),
      '@chicken-heist/simulation': path.resolve(__dirname, '../../packages/simulation/src/index.ts'),
      '@chicken-heist/network': path.resolve(__dirname, '../../packages/network/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    target: 'es2022',
  },
});
