import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`SMOKE FAIL: ${msg}`);
  }
}

// 1. Verify required public files exist
const requiredFiles = [
  'index.html',
  '404.html',
  'en/index.html',
  'en/solutions/industrial-scada-automation.html',
  'en/solutions/smart-agriculture-livestock.html',
  'en/solutions/smart-home-systems.html',
  'en/solutions/smart-vehicle-telemetry.html',
  'cozumler/endustriyel-scada-otomasyon.html',
  'cozumler/akilli-tarim-hayvancilik.html',
  'cozumler/akilli-ev-sistemleri.html',
  'cozumler/akilli-arac-telemetri.html',
  'assets/css/styles.css',
  'assets/js/main.js',
  'assets/js/translations.js',
  'assets/images/iotaim_logo.png',
  'assets/images/iotaim_logo.webp',
  '_headers',
  '_redirects',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  '.well-known/ard.json',
];

for (const rel of requiredFiles) {
  assert(fs.existsSync(path.join(ROOT, rel)), `Missing required file: ${rel}`);
}

// 2. Verify TR & EN translation key parity
const translationsCode = fs.readFileSync(path.join(ROOT, 'assets/js/translations.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(translationsCode, sandbox);
const translations = sandbox.window.IOTAIM_TRANSLATIONS;
assert(translations?.tr && translations?.en, 'Translations must define tr and en');

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const i18nKeys = [
  ...new Set([...indexHtml.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)].map((m) => m[1])),
];
const lookup = (obj, dotted) => dotted.split('.').reduce((acc, k) => (acc ? acc[k] : undefined), obj);

for (const key of i18nKeys) {
  assert(lookup(translations.tr, key) !== undefined, `Missing TR translation key: ${key}`);
  assert(lookup(translations.en, key) !== undefined, `Missing EN translation key: ${key}`);
}

// 3. Verify JSON-LD blocks & SEO meta tags across all HTML pages
const htmlFiles = [
  'index.html',
  '404.html',
  'en/index.html',
  'en/solutions/industrial-scada-automation.html',
  'en/solutions/smart-agriculture-livestock.html',
  'en/solutions/smart-home-systems.html',
  'en/solutions/smart-vehicle-telemetry.html',
  'cozumler/endustriyel-scada-otomasyon.html',
  'cozumler/akilli-tarim-hayvancilik.html',
  'cozumler/akilli-ev-sistemleri.html',
  'cozumler/akilli-arac-telemetri.html',
];

for (const rel of htmlFiles) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  assert(/<title>.+<\/title>/.test(content), `Missing <title> in ${rel}`);
  assert(/<meta[\s\S]*name="description"/.test(content), `Missing meta description in ${rel}`);
  if (rel !== '404.html') {
    assert(/<link rel="canonical"/.test(content), `Missing canonical link in ${rel}`);
  }

  for (const match of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(match[1]);
  }

  // 4. Verify all internal href/src targets exist on disk
  const pageDir = path.dirname(path.join(ROOT, rel));
  for (const linkMatch of content.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const raw = linkMatch[1];
    if (
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('mailto:') ||
      raw.startsWith('#')
    ) {
      continue;
    }
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;
    assert(!clean.endsWith('.html'), `Avoid explicit .html in "${raw}" (${rel})`);
    const resolved = clean.startsWith('/')
      ? path.join(ROOT, clean.slice(1))
      : path.resolve(pageDir, clean);
    const exists =
      fs.existsSync(resolved) ||
      fs.existsSync(`${resolved}.html`) ||
      fs.existsSync(path.join(resolved, 'index.html'));
    assert(exists, `Broken internal link "${raw}" in ${rel}`);
  }
}

console.log(`SMOKE PASS: ${requiredFiles.length} files, ${i18nKeys.length} i18n keys, ${htmlFiles.length} HTML/JSON-LD pages verified.`);
