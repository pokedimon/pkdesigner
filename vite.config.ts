import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const proxy = { '/api/': 'http://127.0.0.1:' + (process.env.PK_PORT ?? '5050') };
export default defineConfig({
  plugins: [react()],
  build: { license: { fileName: 'THIRD-PARTY.md' } },
  server: {
    proxy,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/instance/**',
        '**/.venv/**',
        '**/*.{db,sqlite,sqlite3}*',
      ],
    },
    watch: { ignored: ['**/instance/**', '**/.venv/**'] },
  },
  preview: { proxy },
});
