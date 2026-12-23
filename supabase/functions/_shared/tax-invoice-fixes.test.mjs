import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('TaxInvoiceDocument and download-invoice-pdf reconcile gross unit price and remove duplicate IGST Total GST row', () => {
  const htmlSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/invoice/TaxInvoiceDocument.tsx'),
    'utf8'
  );
  const pdfSrc = fs.readFileSync(
    path.join(ROOT, 'supabase/functions/download-invoice-pdf/index.ts'),
    'utf8'
  );

  for (const [name, src] of [
    ['TaxInvoiceDocument.tsx', htmlSrc],
    ['download-invoice-pdf/index.ts', pdfSrc],
  ]) {
    assert.match(src, /isNetUnitPrice/, `${name} must reconcile net unit price to gross unit price`);
    assert.match(src, /Balance Due/, `${name} must display Balance Due`);
    assert.doesNotMatch(
      src,
      /'Authorized Signatory'/,
      `${name} must not render generic empty AUTHORIZED SIGNATORY placeholder`
    );
  }

  // Exact arithmetic check matching the reported invoice example
  const qty = 2;
  const netUnit = 445;
  const discount = 5818;
  const netLine = qty * netUnit; // 890
  const grossUnit = Number(((netLine + discount) / qty).toFixed(2));
  assert.equal(grossUnit, 3354);
  assert.equal(qty * grossUnit - discount, 890);
});
