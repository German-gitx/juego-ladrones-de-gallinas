import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@chicken-heist/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
      '@chicken-heist/game-config': path.resolve(__dirname, 'packages/game-config/src/index.ts'),
      '@chicken-heist/simulation': path.resolve(__dirname, 'packages/simulation/src/index.ts'),
      '@chicken-heist/network': path.resolve(__dirname, 'packages/network/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts'],
    globals: false,
  },
});
