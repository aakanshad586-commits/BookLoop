import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiPort = process.env.PORT || process.env.API_PORT || '3002';
const env = { ...process.env, API_PORT: apiPort };

const api = spawn(process.execPath, [path.join(root, 'server', 'index.mjs')], {
  cwd: root,
  env,
  stdio: 'inherit',
});

const vite = spawn(
  process.execPath,
  [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')],
  {
    cwd: root,
    env,
    stdio: 'inherit',
  },
);

function shutdown() {
  api.kill('SIGTERM');
  vite.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
vite.on('exit', (code) => {
  api.kill('SIGTERM');
  process.exit(code ?? 0);
});
