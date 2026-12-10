import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from https://<user>.github.io/MuscleMap/
export default defineConfig({
  base: '/MuscleMap/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
  },
});
