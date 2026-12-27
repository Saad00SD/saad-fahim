import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

/** The dashboard handles a GitHub key, so the built page may only talk to GitHub's API and itself. */
const adminPolicy = (): Plugin => ({
  name: 'admin-content-security-policy',
  apply: 'build',
  transformIndexHtml(html, ctx) {
    if (!ctx.path.startsWith('/admin/')) return html;
    const policy = [
      "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:",
      "connect-src 'self' https://api.github.com", "frame-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
    ].join('; ');
    return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }];
  },
});

export default defineConfig({
  server: { port: 8080 },
  plugins: [react(), adminPolicy()],
  base: '/saad-fahim/',
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: {
    rollupOptions: { input: { site: path.resolve(__dirname, 'index.html'), admin: path.resolve(__dirname, 'admin/index.html') } },
  },
});
