import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { exec } from 'child_process';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'direct-typing-bridge',
      configureServer(server) {
        server.middlewares.use('/api/type', (req, res) => {
          if (req.method === 'POST') {
            const pasteScript = path.resolve(__dirname, 'scripts', 'paste.vbs');
            exec(`wscript //nologo "${pasteScript}"`, (err) => {
              res.setHeader('Content-Type', 'application/json');
              if (err) {
                res.statusCode = 500;
                res.end(JSON.stringify({ success: false, error: err.message }));
              } else {
                res.statusCode = 200;
                res.end(JSON.stringify({ success: true }));
              }
            });
          } else {
            res.statusCode = 405;
            res.end();
          }
        });
      }
    }
  ],
  server: {
    port: 5178,
    strictPort: false,
    host: true
  }
});
