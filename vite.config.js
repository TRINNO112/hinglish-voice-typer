import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execFile } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function isLoopbackAddress(addr = '') {
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function triggerLocalPaste(cb) {
  if (process.platform === 'win32') {
    const pasteScript = path.resolve(__dirname, 'scripts', 'paste.vbs');
    execFile('wscript', ['//nologo', pasteScript], cb);
    return;
  }
  if (process.platform === 'darwin') {
    execFile('osascript', ['-e', 'tell application "System Events" to keystroke "v" using command down'], cb);
    return;
  }
  if (process.platform === 'linux') {
    execFile('xdotool', ['key', 'ctrl+v'], cb);
    return;
  }
  cb(new Error(`Direct paste not supported on ${process.platform}`));
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'direct-typing-bridge',
      configureServer(server) {
        server.middlewares.use('/api/type', (req, res) => {
          res.setHeader('Content-Type', 'application/json');
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.end(JSON.stringify({ success: false, error: 'Method not allowed' }));
            return;
          }

          // Restrict direct paste strictly to local loopback requests from this app
          const remote = req.socket?.remoteAddress || '';
          const origin = req.headers.origin || '';
          if (!isLoopbackAddress(remote) || (origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
            res.statusCode = 403;
            res.end(JSON.stringify({ success: false, error: 'Forbidden outside localhost' }));
            return;
          }

          triggerLocalPaste((err) => {
            if (err) {
              res.statusCode = 501;
              res.end(JSON.stringify({ success: false, error: err.message }));
            } else {
              res.statusCode = 200;
              res.end(JSON.stringify({ success: true }));
            }
          });
        });
      }
    }
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          lexicon: ['./src/utils/lexicon-5000.js'],
          peerjs: ['peerjs']
        }
      }
    }
  },
  server: {
    port: 5178,
    strictPort: false,
    host: '127.0.0.1'
  }
});
