/**
 * The MFA secret must never leave our site, and pages must not pull scripts from a CDN at run time.
 * (1) the authenticator QR is drawn locally with the `qrcode` package, not by api.qrserver.com;
 * (2) three, gsap and ScrollTrigger come from our own build, not cdnjs.
 */
const fs = require('fs');
const path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8');

describe('no third party at run time', () => {
  it('the MFA QR code is generated locally, never sent to api.qrserver.com', () => {
    const src = read('views/MyTabsConfiguration/sections/AccountSection.jsx');
    expect(src).not.toMatch(/qrserver\.com/);
    expect(src).toMatch(/from 'qrcode'|from "qrcode"/);
  });

  it('SubscriptionView does not load scripts from cdnjs', () => {
    const src = read('views/Subscription/SubscriptionView.jsx');
    expect(src).not.toMatch(/cdnjs\.cloudflare\.com/);
  });

  it('no source file loads a script or image from cdnjs or qrserver', () => {
    const bad = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|jsx)$/.test(e.name) && !/\.test\./.test(e.name) && /cdnjs\.cloudflare\.com|api\.qrserver\.com/.test(fs.readFileSync(p, 'utf8'))) bad.push(path.relative(__dirname, p));
    });
    walk(__dirname);
    expect(bad).toEqual([]);
  });
});
