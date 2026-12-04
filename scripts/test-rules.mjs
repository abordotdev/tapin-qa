import { spawn } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, createWriteStream } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const localJava = path.resolve('.local-data/tools/java');
const java =
  process.env.TAPIN_JAVA ||
  (existsSync(localJava)
    ? path.join(localJava, readdirSync(localJava)[0], 'bin', 'java.exe')
    : 'java');
const emulatorFolder = path.join(homedir(), '.cache/firebase/emulators');
const jar =
  process.env.TAPIN_FIRESTORE_JAR ||
  (existsSync(emulatorFolder)
    ? readdirSync(emulatorFolder)
        .filter((name) => /^cloud-firestore-emulator.*\.jar$/.test(name))
        .sort()
        .at(-1)
    : null);
if (!jar)
  throw new Error('Install the Firestore emulator with firebase setup:emulators:firestore.');
mkdirSync('.local-data/rules', { recursive: true });
const log = createWriteStream('.local-data/rules/emulator.log');
// The emulator's validation bundle has no Polish translation; force English.
const emulator = spawn(
  java,
  [
    '-Duser.language=en',
    '-Duser.country=US',
    '-jar',
    path.isAbsolute(jar) ? jar : path.join(emulatorFolder, jar),
    '--host',
    '127.0.0.1',
    '--port',
    '8188',
    '--project_id',
    'demo-tapin',
  ],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
);
emulator.stdout.pipe(log);
emulator.stderr.pipe(log);
let startupError;
emulator.on('error', (error) => {
  startupError = error;
});
try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (startupError) throw startupError;
    if (emulator.exitCode !== null)
      throw new Error('Firestore emulator exited. See .local-data/rules/emulator.log');
    try {
      ready = (await fetch('http://127.0.0.1:8188/', { signal: AbortSignal.timeout(1000) })).ok;
    } catch {
      /* Wait for the emulator listening socket. */
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error('Firestore emulator startup timed out.');
  const child = spawn(process.execPath, ['--test', 'tests/rules/firestore.test.mjs'], {
    stdio: 'inherit',
    windowsHide: true,
    env: { ...process.env, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8188' },
  });
  process.exitCode = await new Promise((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
} finally {
  emulator.kill();
  log.end();
}
