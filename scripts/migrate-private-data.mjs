// Run only with an explicitly authorized project administrator access token.
// Preview is the default. Backups remain outside version control.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import {
  listDocuments,
  commitWrites,
  updateWrite,
  documentName,
  encodeValue,
} from '../public/js/rest.js';
import { expiryMillis } from '../public/js/dates.js';

const token = process.env.TAPIN_MIGRATION_TOKEN;
if (!token) throw new Error('Set TAPIN_MIGRATION_TOKEN to an administrator access token.');
const apply = process.argv.includes('--apply');
const emails = JSON.parse(
  await readFile('.local-data/privacy-migration/access-emails.json', 'utf8')
);
if (
  !Array.isArray(emails) ||
  !emails.length ||
  emails.some((email) => typeof email !== 'string' || !/^[^/@\s]+@[^/@\s]+$/.test(email))
)
  throw new Error('A nonempty private admission list is required.');
const studios = await listDocuments('studios', token);
const batches = [];
const backup = [];
for (const studio of studios) {
  const path = `studios/${studio.slug}`;
  const announcements = await listDocuments(`${path}/announcements`, token);
  backup.push({ studio, announcements });
  batches.push([updateWrite(path, {}, { updateTime: studio.updateTime })]);
  for (const announcement of announcements) {
    batches.push([
      updateWrite(
        `${path}/announcements/${announcement.slug}`,
        {
          visibility: announcement.visibility || 'live',
          expiresAtMillis:
            announcement.expiresAtMillis ?? expiryMillis(announcement.signupsUntil || ''),
        },
        { updateTime: announcement.updateTime }
      ),
    ]);
  }
}
console.log(
  `Prepared ${studios.length} studios and ${batches.length - studios.length} announcements. No private values printed.`
);
if (apply) {
  const folder = `.local-data/privacy-migration/${new Date().toISOString().replaceAll(':', '-')}`;
  await mkdir(folder, { recursive: true });
  await writeFile(`${folder}/backup.json`, JSON.stringify(backup, null, 2), { flag: 'wx' });
  await commitWrites(
    emails.map((email) => ({
      update: {
        name: documentName(`panelAccess/${email.trim().toLowerCase()}`),
        fields: { enabled: encodeValue(true) },
      },
    })),
    token
  );
  for (const batch of batches) await commitWrites(batch, token);
  console.log(
    'Public projections prepared; original owner data and historical statistics retained.'
  );
  console.log('Deploy the matching Firestore rules and Hosting to close legacy public reads.');
} else console.log('Preview only. No remote writes. Use --apply only with release authorization.');
