// Build royalmaildemopostal-eb.zip from the eb-bundle/ directory.
import { createWriteStream } from 'fs';
import { resolve } from 'path';
import { execSync } from 'child_process';

try {
  execSync('npm install archiver --silent --no-save', { cwd: resolve('.'), stdio: 'inherit' });
} catch {
  /* archiver may already be installed globally */
}

const archiver = (await import('archiver')).default;
const bundleDir = resolve('eb-bundle');
const outPath = resolve('royalmaildemopostal-eb.zip');

const output = createWriteStream(outPath);
const archive = archiver('zip', { zlib: { level: 9 } });

output.on('close', () => {
  console.log(`Created ${outPath} (${(archive.pointer() / 1024).toFixed(0)} KB)`);
});

archive.on('error', (err) => { throw err; });
archive.pipe(output);

archive.directory(bundleDir, false);
await archive.finalize();
