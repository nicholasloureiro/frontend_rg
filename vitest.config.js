import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Test-only config — extends/overrides vite.config.js via vitest's `test` key.
// Run: `npm test`
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: true,
    exclude: ['node_modules', 'dist', '.git'],
    // The OS wizard page tests render the whole form and take 4-7s each; under a
    // loaded machine the 5s default made them fail at random, not on a bug.
    testTimeout: 20000,
  },
})
