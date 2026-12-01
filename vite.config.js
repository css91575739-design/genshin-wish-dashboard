import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    server: {
        proxy: {
            '/api/hoyoverse': {
                target: 'https://public-operation-hk4e-sg.hoyoverse.com',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api\/hoyoverse/, ''),
            },
        },
    },
});