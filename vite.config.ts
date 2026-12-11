import { defineConfig } from 'vite';

export default defineConfig({
  base: '/v2fun-museum/',
  server: { port: 5173, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
} as never);
