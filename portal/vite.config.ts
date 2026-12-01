import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The shared code sits next to the Expo app, whose tsconfig extends expo/tsconfig.base. Netlify installs only the
  // portal's packages, so give esbuild the portal's own settings instead of letting it find the app's tsconfig.
  esbuild: { tsconfigRaw: JSON.stringify({ compilerOptions: { jsx: 'react-jsx', useDefineForClassFields: true } }) },
  server: { fs: { allow: ['..'] } },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/setupTests.ts'] },
});
