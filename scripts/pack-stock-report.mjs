import {createCipheriv, randomBytes, scryptSync} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

// Private HTML and credentials stay outside the deployed repository.
const [lessonPath, codePath, instructorKeyPath] = process.argv.slice(2);
if (!instructorKeyPath) throw new Error('Usage: pack-stock-report <lesson.html> <code-file> <instructor-key-file>');
const code = readFileSync(codePath, 'utf8').trim().toUpperCase().replace(/[\s-]/g, '');
const instructor = readFileSync(instructorKeyPath, 'utf8').trim();
if (!/^[A-Z0-9]{8,40}$/.test(code) || !/^[a-f0-9]{64}$/.test(instructor)) throw new Error('Invalid private input format');
const lesson = readFileSync(lessonPath);
for (const [file, key] of [
  ['student-stock-report-lesson-v1.bin', scryptSync(code, 'bcc-stock-report-student-v1', 32)],
  ['stock-report-lesson-v1.bin', Buffer.from(instructor, 'hex')]
]) {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
  const sealed = Buffer.concat([iv, cipher.update(lesson), cipher.final(), cipher.getAuthTag()]);
  writeFileSync(new URL('../classroom/' + file, import.meta.url), sealed);
}
