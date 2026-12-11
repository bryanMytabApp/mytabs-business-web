/**
 * keeptabs.app must not load fonts, icons or styles from Google or any other host: a visitor's address must not go
 * to a third party just by opening a page (GDPR). The font files ship inside our own build.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function sourceFiles(dir, out = []) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') sourceFiles(p, out); }
    else if (/\.(css|scss|js|jsx|ts|tsx|html)$/.test(e.name) && !/\.(test|spec)\./.test(e.name) && !p.endsWith('selfHostedFonts.test.js')) out.push(p);
  });
  return out;
}

describe('keeptabs.app loads no fonts or styles from other hosts', () => {
  it('index.html has no Google font link, preconnect or other third-party stylesheet', () => {
    const html = read('public/index.html');
    const tags = [...html.matchAll(/<link[^>]*>/gi)].map((m) => m[0]).filter((t) => /(?:href)=["']https?:\/\/(?!16psjhr9ni|mytabs-core-prod)/i.test(t) && /rel=["'](?:stylesheet|preload|preconnect|dns-prefetch)["']/i.test(t));
    expect(tags).toEqual([]);
  });

  it('no source file mentions fonts.googleapis.com or fonts.gstatic.com', () => {
    const bad = sourceFiles(path.join(root, 'src')).filter((f) => /fonts\.(googleapis|gstatic)\.com/.test(fs.readFileSync(f, 'utf8')));
    expect(bad.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('the app entry imports the font files from our own packages', () => {
    const entry = read('src/index.js');
    ['@fontsource/outfit/400.css', '@fontsource/outfit/700.css', '@fontsource/nunito/400.css', '@fontsource/nunito/900.css',
      '@fontsource/poppins/400.css', '@fontsource/poppins/700.css', 'material-icons/iconfont/material-icons.css', 'material-symbols/outlined.css']
      .forEach((f) => expect(entry).toContain(f));
  });

  it('the font packages are installed', () => {
    ['@fontsource/outfit', '@fontsource/nunito', '@fontsource/poppins', 'material-icons', 'material-symbols']
      .forEach((p) => expect(fs.existsSync(path.join(root, 'node_modules', p, 'package.json'))).toBe(true));
  });
});
