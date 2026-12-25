import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getGstStateByCode,
  normalizeGstState,
  validateGstStatePair,
  validateGstin,
} from '../../../src/lib/gst/gst-engine.ts';

describe('GST State Name & State Code Normalization and Validation', () => {
  it('accepts valid 27 + Maharashtra pair without normalization', () => {
    assert.equal(validateGstStatePair('Maharashtra', '27').valid, true);
    const norm = normalizeGstState('Maharashtra', '27');
    assert.deepEqual(norm, {
      code: '27',
      name: 'Maharashtra',
      valid: true,
      wasNormalized: false,
    });
    assert.equal(getGstStateByCode('27')?.name, 'Maharashtra');
  });

  it('rejects 27 + Maharashtra221 in strict validation and normalizes 27 to Maharashtra', () => {
    const strict = validateGstStatePair('Maharashtra221', '27');
    assert.equal(strict.valid, false);
    assert.match(strict.error ?? '', /does not match state code 27 \(Maharashtra\)/i);

    const norm = normalizeGstState('Maharashtra221', '27');
    assert.deepEqual(norm, {
      code: '27',
      name: 'Maharashtra',
      valid: true,
      wasNormalized: true,
    });
  });

  it('rejects incorrect state-code and state-name combinations', () => {
    assert.equal(validateGstStatePair('Karnataka', '27').valid, false);
    assert.equal(validateGstStatePair('Maharashtra', '33').valid, false);
    assert.equal(validateGstStatePair('Maharashtra', '99').valid, false);
    assert.equal(validateGstStatePair('', '27').valid, false);
  });

  it('validates GSTIN leading two digits against configured state code', () => {
    assert.equal(validateGstin('27AADCE1234F1Z5', '27').valid, true);
    const mismatch = validateGstin('29AADCE1234F1Z5', '27');
    assert.equal(mismatch.valid, false);
    assert.match(mismatch.error ?? '', /does not match selected state code \(27\)/i);
  });

  it('keeps other valid Indian GST state mappings unaffected', () => {
    const samples = [
      ['07', 'Delhi'],
      ['24', 'Gujarat'],
      ['29', 'Karnataka'],
      ['32', 'Kerala'],
      ['33', 'Tamil Nadu'],
      ['36', 'Telangana'],
    ];
    for (const [code, name] of samples) {
      assert.equal(validateGstStatePair(name, code).valid, true);
      assert.equal(getGstStateByCode(code)?.name, name);
    }
  });

  it('is idempotent across repeated fetches (Fetch 1..10) and never appends or mutates state', () => {
    let persisted = { stateCode: '27', registeredState: 'Maharashtra' };
    for (let i = 1; i <= 10; i++) {
      const result = normalizeGstState(persisted.registeredState, persisted.stateCode);
      assert.equal(result.code, '27', `Fetch ${i} code`);
      assert.equal(result.name, 'Maharashtra', `Fetch ${i} name`);
      assert.equal(result.wasNormalized, false, `Fetch ${i} should not mutate`);
      persisted = { stateCode: result.code, registeredState: result.name };
    }
  });

  it('ignores stale concurrent fetch responses using monotonic request IDs', async () => {
    let latestRequestId = 0;
    let state = { stateCode: '', registeredState: '' };

    const simulateFetch = (delayMs, payload) => {
      const reqId = ++latestRequestId;
      return new Promise((resolve) => {
        setTimeout(() => {
          if (reqId === latestRequestId) {
            const norm = normalizeGstState(payload.registeredState, payload.stateCode);
            state = { stateCode: norm.code, registeredState: norm.name };
          }
          resolve();
        }, delayMs);
      });
    };

    // Older stale response resolves AFTER newer response
    const first = simulateFetch(30, { stateCode: '27', registeredState: 'Maharashtra221' });
    const second = simulateFetch(5, { stateCode: '27', registeredState: 'Maharashtra' });
    await Promise.all([first, second]);

    assert.deepEqual(state, { stateCode: '27', registeredState: 'Maharashtra' });
  });
});
