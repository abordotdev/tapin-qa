import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function files(root) {
  return readdirSync(root, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory() ? files(path.join(root, entry.name)) : [path.join(root, entry.name)]
    )
    .sort();
}
const digest = createHash('sha256');
for (const file of [
  'firestore.rules',
  ...files('public').filter(
    (file) =>
      !file.replaceAll('\\', '/').startsWith('public/demo/') &&
      path.basename(file) !== 'version.json'
  ),
]) {
  digest.update(file.replaceAll('\\', '/'));
  digest.update(readFileSync(file));
}
const build = digest.digest('hex').slice(0, 16);
writeFileSync('public/version.json', JSON.stringify({ build }, null, 2) + '\n');
console.log('Application version: ' + build);
