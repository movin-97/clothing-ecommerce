import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { validateAndSanitizeSvg } from './svg-sanitizer.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

test('Valid transparent SVG logo passes and preserves paths, viewBox, fills, gradients, and opacity', () => {
  const valid = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5B0B2D"/><stop offset="100%" stop-color="#D8B46F"/></linearGradient></defs><g opacity="0.95"><path d="M10 10 L90 90" stroke="url(#g1)" stroke-width="4" fill="none"/></g></svg>`;
  const res = validateAndSanitizeSvg(valid);
  assert.equal(res.valid, true);
  assert.match(res.sanitizedSvg, /viewBox="0 0 100 100"/);
  assert.match(res.sanitizedSvg, /linearGradient id="g1"/);
  assert.match(res.sanitizedSvg, /stroke="url\(#g1\)"/);
  assert.match(res.sanitizedSvg, /opacity="0.95"/);
});

test('Official Brand Kit SVG logo passes strict sanitizer', () => {
  const svg = read('public/brand/header-horizontal-light-transparent.svg');
  const res = validateAndSanitizeSvg(svg);
  assert.equal(res.valid, true, res.error);
});

test('Rejects script, event handlers, foreignObject, external URLs, javascript URLs, unsafe CSS, XXE, and malformed XML', () => {
  const badCases = [
    ['script tag', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    ['onload attr', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><path d="M0 0"/></svg>'],
    ['onclick attr', '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" onclick="alert(1)"/></svg>'],
    ['foreignObject', '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>hi</div></foreignObject></svg>'],
    ['href attr', '<svg xmlns="http://www.w3.org/2000/svg"><g href="https://evil.com/x.svg"/></svg>'],
    ['xlink:href attr', '<svg xmlns="http://www.w3.org/2000/svg"><g xlink:href="javascript:alert(1)"/></svg>'],
    ['external url fill', '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://evil.com/p.svg#x)"/></svg>'],
    ['unsafe css import', '<svg xmlns="http://www.w3.org/2000/svg"><rect style="@import url(https://evil.com/x.css)"/></svg>'],
    ['data uri', '<svg xmlns="http://www.w3.org/2000/svg"><rect style="background:data:text/html,hi"/></svg>'],
    ['doctype xxe', '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"/>'],
    ['style tag', '<svg xmlns="http://www.w3.org/2000/svg"><style>body{background:red}</style></svg>'],
    ['malformed unclosed', '<svg xmlns="http://www.w3.org/2000/svg"><g><path d="M0 0"/>'],
    ['non-svg root', '<html xmlns="http://www.w3.org/2000/svg"></html>'],
    ['oversized', `<svg xmlns="http://www.w3.org/2000/svg"><path d="${'M0 0 '.repeat(450_000)}"/></svg>`],
  ];

  for (const [label, svg] of badCases) {
    const res = validateAndSanitizeSvg(svg);
    assert.equal(res.valid, false, `Expected rejection for ${label}`);
  }
});

test('General Settings routes logo uploads through upload-brand-logo and keeps product-media SVG-free', () => {
  const settingsSrc = read('src/app/admin/settings/general/page.tsx');
  assert.match(settingsSrc, /upload-brand-logo/);
  assert.match(settingsSrc, /image\/svg\+xml/);
  assert.match(settingsSrc, /image\/jpeg/);
  assert.match(settingsSrc, /image\/png/);

  const storageSrc = read('src/lib/supabase/storage.ts');
  assert.doesNotMatch(storageSrc, /'image\/svg\+xml'/);
  assert.match(storageSrc, /PRODUCT_MEDIA[\s\S]*?\['image\/jpeg', 'image\/png', 'image\/webp', 'image\/avif'\]/);
});
