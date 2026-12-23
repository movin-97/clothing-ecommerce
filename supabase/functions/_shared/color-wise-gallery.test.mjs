import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveDefaultColor,
  resolveColorGalleryImages,
  resolveProductCardImages,
  promotePrimaryImage,
  reorderGalleryImage,
  removeGalleryImage,
} from '../../../src/features/products/utils/color-gallery.ts';

const ROOT = process.cwd();

test('resolveDefaultColor selects first color with dedicated gallery or first color', () => {
  const colors = [
    { name: 'Black', hex: '#000000', images: [] },
    { name: 'Red', hex: '#ff0000', images: ['red-1.jpg', 'red-2.jpg'] },
  ];
  assert.equal(resolveDefaultColor(colors)?.name, 'Red');
  assert.equal(resolveDefaultColor([{ name: 'Green', hex: '#00ff00', images: [] }])?.name, 'Green');
  assert.equal(resolveDefaultColor([]), null);
});

test('resolveColorGalleryImages strictly isolates per-color galleries and preserves legacy fallback', () => {
  const black = { name: 'Black', hex: '#000000', images: ['b1.jpg', 'b2.jpg', 'b3.jpg', 'b4.jpg'] };
  const red = { name: 'Red', hex: '#ff0000', images: ['r1.jpg', 'r2.jpg'] };
  const greenEmpty = { name: 'Green', hex: '#00ff00', images: [] };
  const legacy = ['legacy-1.jpg', 'legacy-2.jpg'];

  // Dedicated color galleries stay strictly isolated
  assert.deepEqual(resolveColorGalleryImages(black, [black, red, greenEmpty], legacy), [
    'b1.jpg',
    'b2.jpg',
    'b3.jpg',
    'b4.jpg',
  ]);
  assert.deepEqual(resolveColorGalleryImages(red, [black, red, greenEmpty], legacy), [
    'r1.jpg',
    'r2.jpg',
  ]);
  // Empty Green must NOT leak Black or legacy images when other colors have dedicated galleries
  assert.deepEqual(resolveColorGalleryImages(greenEmpty, [black, red, greenEmpty], legacy), []);

  // Legacy product with ZERO color-specific galleries continues using legacy images
  const legacyColor = { name: 'Ivory', hex: '#fffff0', images: [] };
  assert.deepEqual(resolveColorGalleryImages(legacyColor, [legacyColor], legacy), legacy);
});

test('resolveProductCardImages keeps primary and hover image within the same color', () => {
  const product = {
    colors: [
      { name: 'Black', hex: '#000000', images: ['b-front.jpg', 'b-side.jpg'] },
      { name: 'Red', hex: '#ff0000', images: ['r-front.jpg', 'r-side.jpg'] },
    ],
    images: ['legacy.jpg'],
  };
  assert.deepEqual(resolveProductCardImages(product), {
    primary: 'b-front.jpg',
    secondary: 'b-side.jpg',
  });
});

test('promotePrimaryImage, reorderGalleryImage, and removeGalleryImage behave deterministically', () => {
  const imgs = ['front.jpg', 'side.jpg', 'back.jpg', 'detail.jpg'];
  // Promote back.jpg to primary (index 0)
  assert.deepEqual(promotePrimaryImage(imgs, 2), ['back.jpg', 'front.jpg', 'side.jpg', 'detail.jpg']);
  // Reorder side.jpg right
  assert.deepEqual(reorderGalleryImage(imgs, 1, 2), ['front.jpg', 'back.jpg', 'side.jpg', 'detail.jpg']);
  // Delete primary -> next image becomes primary
  assert.deepEqual(removeGalleryImage(imgs, 0), ['side.jpg', 'back.jpg', 'detail.jpg']);
  // Delete last remaining image -> empty
  assert.deepEqual(removeGalleryImage(['only.jpg'], 0), []);
});

test('Admin create/edit pages wire ColorWiseGalleryEditor and PDP uses strict isolation helpers', () => {
  const newSrc = fs.readFileSync(path.join(ROOT, 'src/app/admin/products/new/page.tsx'), 'utf8');
  const editSrc = fs.readFileSync(path.join(ROOT, 'src/app/admin/products/[productId]/edit/page.tsx'), 'utf8');
  const pdpSrc = fs.readFileSync(path.join(ROOT, 'src/features/products/components/ProductDetailInteractive.tsx'), 'utf8');
  const gallerySrc = fs.readFileSync(path.join(ROOT, 'src/features/products/components/ProductGallery.tsx'), 'utf8');

  assert.match(newSrc, /ColorWiseGalleryEditor/);
  assert.match(editSrc, /ColorWiseGalleryEditor/);
  assert.match(pdpSrc, /resolveColorGalleryImages/);
  assert.match(pdpSrc, /resolveDefaultColor/);
  assert.match(gallerySrc, /Image Unavailable/);
  assert.doesNotMatch(gallerySrc, /images\.unsplash\.com/, 'Empty color gallery must not show random stock dress');
});
