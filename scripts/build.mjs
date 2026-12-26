import {createHash} from 'node:crypto';
import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const app = new URL('app/', root);
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const allow = /^(?:[\w/-]+\/)?[\w.-]+\.(?:html|css|mjs|js|ttf|png|gz|webmanifest)$|^(?:assets|vendor)\/LICENSE-[\w-]+$/;
const forbidden = /(?:\.(?:pdf|rar|zip|smartbook|sqlite3?|env)$|(?:^|\/)(?:data|prepared|private|book)(?:\/|\.|$))/i;

async function files(dir, prefix = '') {
  const entries = await readdir(dir, {withFileTypes: true});
  const paths = await Promise.all(entries.map(item => {
    const name = prefix + item.name;
    if (item.isDirectory()) return files(new URL(item.name + '/', dir), name + '/');
    if (!item.isFile() || !allow.test(name) || forbidden.test(name)) throw new Error('Forbidden build input: '+name);
    return name;
  }));
  return paths.flat().sort();
}

const paths = await files(app);
const hash = createHash('sha256');
hash.update(pkg.version);
const template = await readFile(new URL('scripts/sw-template.js', root), 'utf8');
hash.update(template);
const lock = JSON.parse(await readFile(new URL('vendor-lock.json', root), 'utf8'));
for (const name of paths) {
  const bytes = await readFile(new URL(name, app));
  hash.update(name).update(bytes);
  if (name.startsWith('vendor/') || name.startsWith('assets/Vazirmatn-') || name === 'assets/LICENSE-Vazirmatn') {
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== lock.files[name]) throw new Error('Dependency checksum mismatch: ' + name);
  }
}
if (Object.keys(lock.files).some(name => !paths.includes(name))) throw new Error('A locked dependency is missing');
const version = pkg.version + '-' + hash.digest('hex').slice(0, 16);
await rm(dist, {recursive: true, force: true});
await mkdir(dist, {recursive: true});
await cp(fileURLToPath(app), fileURLToPath(dist), {recursive: true});
const html = await readFile(new URL('index.html',dist),'utf8');
await writeFile(new URL('index.html',dist),html.replace(/(id="about-version">)[^<]+/, (_,prefix)=>prefix+pkg.version));
const offline = paths;
await writeFile(new URL('sw.js', dist), template.replace('__VERSION__', JSON.stringify(version))
  .replace('__FILES__', JSON.stringify(offline.map(path => './'+path))));
await writeFile(new URL('.nojekyll', dist), '');
console.log('Book Worm ' + version + ' · ' + offline.length + ' offline assets');
