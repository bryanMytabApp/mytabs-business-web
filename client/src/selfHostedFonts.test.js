/**
 * The business web app must not load fonts or styles from Google or other hosts (a visitor's address must not go to a
 * third party just by opening a page). The font files ship inside our own build (src/fonts.js).
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const OUTSIDE = /fonts\.(googleapis|gstatic)\.com/;

function sourceFiles(dir, out = []) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') sourceFiles(p, out); }
    else if (/\.(css|js|jsx|html)$/.test(e.name) && !p.endsWith('selfHostedFonts.test.js')) out.push(p);
  });
  return out;
}

describe('business web app loads no fonts from other hosts', () => {
  it('no source or public file mentions fonts.googleapis.com or fonts.gstatic.com', () => {
    const bad = [...sourceFiles(path.join(root, 'src')), ...sourceFiles(path.join(root, 'public'))]
      // comments that explain the change may name the old host; code and styles may not
      .filter((f) => OUTSIDE.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '')))
      .map((f) => path.relative(root, f));
    expect(bad).toEqual([]);
  });

  it('the app entry imports the font files from our own packages, and they are installed', () => {
    expect(fs.readFileSync(path.join(root, 'src', 'index.js'), 'utf8')).toMatch(/import '\.\/fonts'/);
    const fonts = fs.readFileSync(path.join(root, 'src', 'fonts.js'), 'utf8');
    ['@fontsource/nunito/700.css', '@fontsource/outfit/400.css', '@fontsource/poppins/400.css', '@fontsource/material-icons/latin-400.css',
      '@fontsource-variable/material-symbols-outlined/wght.css'].forEach((f) => {
      expect(fonts).toContain(f);
      expect(fs.existsSync(path.join(root, 'node_modules', f))).toBe(true);
    });
  });

  it('the icon classes that Google used to define are defined here', () => {
    const css = fs.readFileSync(path.join(root, 'src', 'iconFonts.css'), 'utf8');
    expect(css).toMatch(/\.material-icons\s*\{[^}]*font-family: 'Material Icons'/);
    expect(css).toMatch(/\.material-symbols-outlined\s*\{[^}]*Material Symbols Outlined Variable/);
  });

  it('every font file the css points at exists in the package', () => {
    const fonts = fs.readFileSync(path.join(root, 'src', 'fonts.js'), 'utf8');
    [...fonts.matchAll(/import '([^']+\.css)'/g)].filter((m) => m[1].startsWith('@')).forEach((m) => {
      const css = path.join(root, 'node_modules', m[1]);
      const text = fs.readFileSync(css, 'utf8');
      [...text.matchAll(/url\(([^)]+\.woff2?)\)/g)].forEach((u) => {
        expect(fs.existsSync(path.resolve(path.dirname(css), u[1].replace(/['"]/g, '')))).toBe(true);
      });
    });
  });
});
