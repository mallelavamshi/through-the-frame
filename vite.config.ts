import { defineConfig } from 'vite';

export default defineConfig({
  base: '/through-the-frame/',
  server: { port: 5173, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
} as never);
