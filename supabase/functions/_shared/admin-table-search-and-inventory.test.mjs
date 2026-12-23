import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizePostgrestTerm,
  tokenizeSearchTerms,
  buildPostgrestOrClause,
  matchesAllSearchTerms,
  classifyStockStatus,
  normalizePagination,
  stockStatusSearchLabel,
} from '../../../src/features/admin/utils/admin-table-search.ts';

const ROOT = process.cwd();

test('sanitizePostgrestTerm and tokenizeSearchTerms handle special chars and multi-word input', () => {
  assert.equal(sanitizePostgrestTerm('  blue, (cotton)* "kurta"  '), 'blue cotton kurta');
  assert.deepEqual(tokenizeSearchTerms('  Blue   cotton  blue  kurta '), [
    'blue',
    'cotton',
    'kurta',
  ]);
  assert.equal(
    buildPostgrestOrClause(['name', 'sku'], 'kurta,test'),
    'name.ilike.%kurta test%,sku.ilike.%kurta test%'
  );
});

test('matchesAllSearchTerms performs order-independent multi-word matching and skips sensitive keys', () => {
  const record = {
    name: 'Printed Straight Kurti',
    sku: 'KR-STR-01',
    fabric: 'Pure Cotton',
    price: 599,
    nested: { color: 'Indigo Blue' },
    secretToken: 'should_never_match_xyz999',
    passwordHash: 'hashed_value_abc',
  };
  assert.equal(matchesAllSearchTerms([record], ['blue', 'cotton', 'kurti']), true);
  assert.equal(matchesAllSearchTerms([record], ['599', 'kr-str-01']), true);
  assert.equal(matchesAllSearchTerms([record], ['silk']), false);
  assert.equal(matchesAllSearchTerms([record], ['xyz999']), false, 'Sensitive token key must be excluded');
  assert.equal(matchesAllSearchTerms([record], ['abc']), false, 'Password hash key must be excluded');
});

test('classifyStockStatus handles zero, negative, low-stock threshold, and healthy stock', () => {
  assert.equal(classifyStockStatus(0, 5), 'OUT_OF_STOCK');
  assert.equal(classifyStockStatus(-3, 5), 'OUT_OF_STOCK');
  assert.equal(classifyStockStatus(1, 5), 'LOW_STOCK');
  assert.equal(classifyStockStatus(5, 5), 'LOW_STOCK');
  assert.equal(classifyStockStatus(6, 5), 'IN_STOCK');
  // When safety_stock is 0/unset, default low-stock threshold (5) applies
  assert.equal(classifyStockStatus(3, 0), 'LOW_STOCK');
  assert.equal(classifyStockStatus(10, 0), 'IN_STOCK');
  assert.match(stockStatusSearchLabel('OUT_OF_STOCK'), /out of stock/i);
});

test('normalizePagination clamps out-of-range pages and computes exact ranges', () => {
  // 120 items, filtered to 7 items -> 1 page
  const filtered = normalizePagination(5, 20, 7);
  assert.equal(filtered.page, 1);
  assert.equal(filtered.totalPages, 1);
  assert.equal(filtered.totalCount, 7);
  assert.equal(filtered.from, 0);
  assert.equal(filtered.to, 19);

  // 0 items -> safe page 1, totalPages 1
  const empty = normalizePagination(3, 20, 0);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.totalCount, 0);
});

test('Admin services apply centralized search, deterministic tie-breaker sorts, and full-vault inventory filtering', () => {
  const invSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/services/admin-inventory-service.ts'),
    'utf8'
  );
  assert.match(invSrc, /classifyStockStatus/, 'Inventory must use canonical classifyStockStatus');
  assert.match(invSrc, /\.order\('size',\s*\{\s*ascending:\s*true\s*\}\)/, 'Inventory must sort deterministically by sku + size');
  assert.match(invSrc, /matchesAllSearchTerms/, 'Inventory must search across joined product fields & stock labels');
  assert.match(invSrc, /normalizePagination/, 'Inventory must paginate AFTER filtering');

  const prodSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/services/admin-catalog-service.ts'),
    'utf8'
  );
  assert.match(prodSrc, /tokenizeSearchTerms/, 'Catalog must use centralized multi-word search');
  assert.match(prodSrc, /\.order\('id',\s*\{\s*ascending:\s*false\s*\}\)/, 'Catalog must use deterministic tie-breaker sort');

  const orderSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/services/admin-order-service.ts'),
    'utf8'
  );
  assert.match(orderSrc, /delivery_address->>name/, 'Orders must search nested customer name');
  assert.match(orderSrc, /tracking_number/, 'Orders must search tracking number');
  assert.match(orderSrc, /courier_name/, 'Orders must search courier name');

  const custSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/services/admin-customer-service.ts'),
    'utf8'
  );
  assert.match(custSrc, /tokenizeSearchTerms/, 'Customers must use centralized multi-word search');
  assert.match(custSrc, /account_status/, 'Customers must search account status');
});
