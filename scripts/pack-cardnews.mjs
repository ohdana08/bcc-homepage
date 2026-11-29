import {createCipheriv, randomBytes, scryptSync} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

// Keep the input HTML and credential files outside the deployed repository.
const [lessonPath, codePath, instructorKeyPath] = process.argv.slice(2);
if (!instructorKeyPath) throw new Error('Usage: node scripts/pack-cardnews.mjs <lesson.html> <code-file> <instructor-key-file>');
const code = readFileSync(codePath, 'utf8').trim().toUpperCase().replace(/[\s-]/g, '');
const instructorKey = readFileSync(instructorKeyPath, 'utf8').trim();
if (!/^[A-Z0-9]{10,40}$/.test(code) || !/^[a-f0-9]{64}$/.test(instructorKey)) {
  throw new Error('Check the format of the private code and key files.');
}
const lesson = readFileSync(lessonPath);
const bundles = [
  ['student-cardnews-lesson-v1.bin', scryptSync(code, 'bcc-cardnews-student-v1', 32)],
  ['cardnews-lesson-v1.bin', Buffer.from(instructorKey, 'hex')]
];
for (const [filename, key] of bundles) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const sealed = Buffer.concat([iv, cipher.update(lesson), cipher.final(), cipher.getAuthTag()]);
  writeFileSync(new URL('../classroom/' + filename, import.meta.url), sealed);
}
