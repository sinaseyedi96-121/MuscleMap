import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from https://<user>.github.io/MuscleMap/
export default defineConfig({
  base: '/MuscleMap/',
  plugins: [react()],
  build: {
    // The main chunk carries every exercise file (needed at once for search and the body map):
    // about 860 kB, 220 kB gzipped, for 84 exercises. Anatomy SVGs and pose figures are split out and lazy-loaded.
    chunkSizeWarningLimit: 1100,
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
  },
});
