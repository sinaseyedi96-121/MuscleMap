import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from https://<user>.github.io/MuscleMap/
export default defineConfig({
  base: '/MuscleMap/',
  plugins: [react()],
  build: {
    // The main chunk carries every exercise file (needed at once for search and the body map):
    // about 580 kB, 160 kB gzipped. Anatomy SVGs and pose figures are split out and lazy-loaded.
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
  },
});
