/* package.json version must have a matching "## <version>" entry at the top of CHANGELOG.md. */
import fs from 'node:fs';

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const log = fs.readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');
const first = log.match(/^## (\d+\.\d+\.\d+)\b/m)?.[1];
if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error(`✗ version "${version}" is not semver`); process.exit(1); }
if (first !== version) { console.error(`✗ package.json is ${version} but the newest CHANGELOG entry is ${first ?? 'missing'}`); process.exit(1); }
console.log(`✓ version ${version} matches CHANGELOG`);
