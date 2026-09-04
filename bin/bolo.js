#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec, spawn } from 'child_process';
import net from 'net';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.join(__dirname, '..');

const APP_PORT = 5178;
const APP_URL = `http://localhost:${APP_PORT}`;

const args = process.argv.slice(2);
const command = args[0] ? args[0].toLowerCase() : 'open';

// Help Menu
if (command === 'help' || command === '--help' || command === '-h') {
  console.log(`
🎙️  BOLOHINGLISH CLI ⚡
Speech-to-Romanized-Hinglish Engine

Usage:
  bolo                             Launch BoloHinglish web app in browser
  bolo open                        Launch BoloHinglish web app in browser
  bolo status                      Check if BoloHinglish dev server is active
  bolo help                        Display this help menu

Shortcuts:
  Spacebar                         Toggle listening mic on/off
  Win + R -> cmd -> bolo           Instantly opens BoloHinglish from anywhere
`);
  process.exit(0);
}

// Check Port Utility
function checkPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(400);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

function openBrowser(url, isMini = false) {
  const targetUrl = isMini ? `${url}?compact=true` : url;
  let startCmd;

  if (process.platform === 'win32') {
    if (isMini) {
      // Launch as dedicated Win+H style top-docked floating dialog box
      const psScript = path.join(ROOT_DIR, 'scripts', 'launch-mini.ps1');
      startCmd = `powershell -ExecutionPolicy Bypass -File "${psScript}" || start msedge --app="${targetUrl}" --window-size=720,160 --window-position=360,50 || start ${targetUrl}`;
    } else {
      // Launch in clean standalone desktop window mode
      startCmd = `start msedge --app="${targetUrl}" || start chrome --app="${targetUrl}" || start ${targetUrl}`;
    }
  } else if (process.platform === 'darwin') {
    startCmd = `open "${targetUrl}"`;
  } else {
    startCmd = `xdg-open "${targetUrl}"`;
  }

  exec(startCmd, (err) => {
    if (err) {
      console.log(`⚠️  Could not launch window automatically. Please open ${targetUrl} manually.`);
    } else {
      console.log(`🌐 BoloHinglish window launched: ${targetUrl}`);
    }
  });
}

// Status Command
if (command === 'status' || command === 'info') {
  checkPortOpen(APP_PORT).then((isOpen) => {
    console.log(`\n🎙️  BOLOHINGLISH STATUS`);
    console.log(`----------------------------------`);
    console.log(`Port:    ${APP_PORT}`);
    console.log(`Status:  ${isOpen ? '🟢 ACTIVE & RUNNING' : '⚪ STOPPED'}`);
    console.log(`URL:     ${APP_URL}`);
    console.log(`----------------------------------\n`);
    process.exit(0);
  });
} else {
  // Main Launch App
  launchApp();
}

async function launchApp() {
  const isMini = command === 'mini' || command === 'compact' || args.includes('--mini') || args.includes('--compact');
  const isRunning = await checkPortOpen(APP_PORT);

  if (isRunning) {
    console.log(`\n⚡ BoloHinglish server is already active!`);
    console.log(`🌐 Opening ${isMini ? 'Mini Voice Bar' : 'BoloHinglish'} window...\n`);
    openBrowser(APP_URL, isMini);
    return;
  }

  console.log(`\n==================================================`);
  console.log(`🎙️  STARTING BOLOHINGLISH ENGINE`);
  console.log(`==================================================`);
  console.log(`🚀 Booting Vite dev server on port ${APP_PORT}...`);
  console.log(`🌐 Web App: ${APP_URL}`);
  console.log(`--------------------------------------------------\n`);

  const nodeExec = process.execPath;
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');

  let viteChild;
  if (fs.existsSync(viteBin)) {
    viteChild = spawn(nodeExec, [viteBin, '--port', String(APP_PORT)], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: { ...process.env }
    });
  } else {
    viteChild = spawn('npx', ['vite', '--port', String(APP_PORT)], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      shell: true,
      env: { ...process.env }
    });
  }

  // Watch for Vite server to be ready and trigger browser
  let browserOpened = false;
  const pollTimer = setInterval(async () => {
    if (browserOpened) {
      clearInterval(pollTimer);
      return;
    }
    const ready = await checkPortOpen(APP_PORT);
    if (ready) {
      browserOpened = true;
      clearInterval(pollTimer);
      console.log(`\n🟢 BoloHinglish is live! Opening window...`);
      openBrowser(APP_URL, isMini);
    }
  }, 400);

  // Safety fallback after 15s
  setTimeout(() => {
    if (!browserOpened) {
      clearInterval(pollTimer);
      console.log(`\n⚠️  Opening window at ${APP_URL}...`);
      openBrowser(APP_URL, isMini);
    }
  }, 15000);

  // Handle process shutdown
  const cleanup = () => {
    if (viteChild && !viteChild.killed) {
      if (process.platform === 'win32') {
        try {
          exec(`taskkill /pid ${viteChild.pid} /T /F`, () => {});
        } catch (e) {}
      } else {
        viteChild.kill('SIGINT');
      }
    }
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}
