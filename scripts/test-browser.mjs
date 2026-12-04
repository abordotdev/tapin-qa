import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';

// Start every run from fresh seed data. The store is rewritten in full on each write,
// so records left by earlier runs would make every later run slower.
await rm('.local-data/e2e/documents.json', { force: true });
const server = spawn(process.execPath, ['scripts/local-server.mjs'], {
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, TAPIN_LOCAL_PORT: '4174', TAPIN_LOCAL_DATA_ROOT: '.local-data/e2e' },
});
let serverError = '';
server.stderr.on('data', (chunk) => {
  serverError += chunk;
});
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error(serverError || 'Local test server exited.');
    try {
      ready = (await fetch('http://127.0.0.1:4174/panel')).ok;
    } catch {
      /* Wait for the isolated test server. */
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!ready) throw new Error('Local test server startup timed out.');
  const runner = spawn(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
    { stdio: 'inherit', windowsHide: true }
  );
  process.exitCode = await new Promise((resolve) =>
    runner.on('exit', (code) => resolve(code ?? 1))
  );
} finally {
  server.kill();
}
