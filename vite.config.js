import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// `vite build --mode demo` (npm run build:demo) turns on the public demo mode (src/lib/demo.js).
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: mode === 'demo' ? { 'import.meta.env.VITE_DEMO_MODE': JSON.stringify('1') } : {},
  // Vitest covers the pure logic in src/lib; Playwright smoke tests live in tests/e2e.
  test: {
    include: ['src/**/*.test.js'],
  },
}))
