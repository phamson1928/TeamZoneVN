import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_PROXY_TARGET || 'https://47-131-72-190.sslip.io';
  const useDevProxy = mode === 'development' && env.VITE_API_URL === '/api';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: useDevProxy
      ? {
          proxy: {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
              secure: proxyTarget.startsWith('https'),
              rewrite: (p) => p.replace(/^\/api/, ''),
            },
            '/socket.io': {
              target: proxyTarget,
              changeOrigin: true,
              secure: proxyTarget.startsWith('https'),
              ws: true,
            },
          },
        }
      : undefined,
  };
});
