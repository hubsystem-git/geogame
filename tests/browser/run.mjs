// npm run test:browser                    everything in this folder
// npm run test:browser -- list spelling   just list.mjs and spelling.mjs
// npm run test:browser -- screens --test-name-pattern="iPad mini"   just the tests with that in their names
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const here = import.meta.dirname, all = fs.readdirSync(here).filter(f => f.endsWith('.mjs') && !['lib.mjs', 'run.mjs'].includes(f)).map(f => f.slice(0, -4));
const words = process.argv.slice(2), options = words.filter(w => w.startsWith('--')), wanted = words.filter(w => !w.startsWith('--')), unknown = wanted.filter(w => !all.includes(w));
if (unknown.length) { console.error(`There's no ${unknown.join(' or ')}. There's ${all.join(', ')}.`); process.exit(1); }
// Two at a time: any more, and they slow each other down enough to fail.
process.exit(spawnSync(process.execPath, ['--test', '--test-concurrency=2', '--test-reporter=spec', ...options, ...(wanted.length ? wanted : all).map(w => path.join(here, `${w}.mjs`))], { stdio: 'inherit' }).status ?? 1);
