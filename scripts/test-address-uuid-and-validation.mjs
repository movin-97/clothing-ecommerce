import test from 'node:test';
import assert from 'node:assert/strict';

// Test Suite: ATELIER WOMEN Customer Address UUID & Form Validation Verification

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function formatAuthError(error) {
  if (!error) return 'An unexpected error occurred. Please try again.';

  if (typeof error === 'object' && error !== null) {
    const err = error;
    const msg = (err.message ?? '').toLowerCase();

    if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
      return 'Invalid email address or password. Please verify your credentials and try again.';
    }
    if (msg.includes('already registered') || msg.includes('user already exists')) {
      return 'An account with this email address already exists. Please sign in or reset your password.';
    }
    if (msg.includes('password') && (msg.includes('short') || msg.includes('weak') || msg.includes('characters'))) {
      return 'Password is too weak. Please ensure it is at least 6 characters with a combination of letters and numbers.';
    }
    if (msg.includes('valid email') || msg.includes('invalid email')) {
      return 'Please enter a valid email address.';
    }
    if (msg.includes('rate limit') || msg.includes('too many requests')) {
      return 'Access to this account has been temporarily disabled due to many failed attempts. Please try again later.';
    }
    if (msg.includes('network') || msg.includes('failed to fetch')) {
      return 'Network connection interrupted. Please check your internet connectivity and try again.';
    }
    if (msg.includes('expired') || msg.includes('token has expired')) {
      return 'This verification link has expired. Please request a fresh link.';
    }
    if (msg.includes('invalid input syntax for type uuid') || msg.includes('type uuid')) {
      return 'Unable to process address identifier. Please refresh the page and try again.';
    }
    if (msg.includes('check constraint') || msg.includes('pincode')) {
      return 'Please verify that all fields, including a valid 6-digit postal code, are correctly entered.';
    }
    if (msg.includes('row-level security') || msg.includes('permission denied')) {
      return 'You do not have authorization to modify this address record.';
    }
    if (msg.includes('foreign key') || msg.includes('profiles')) {
      return 'User profile could not be verified. Please sign in again.';
    }
    if (err.message) {
      return err.message;
    }
  }

  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('invalid input syntax for type uuid') || msg.includes('type uuid')) {
      return 'Unable to process address identifier. Please refresh the page and try again.';
    }
    return error.message;
  }

  return 'An unexpected error occurred while processing your request. Please try again.';
}

test('UUID Validation & Legacy Prefix Elimination', async (t) => {
  await t.test('Standard RFC 4122 v4 UUID passes regex validation', () => {
    const validUuid = crypto.randomUUID();
    assert.match(validUuid, UUID_REGEX);
  });

  await t.test('Legacy prefixed ID "addr_1794996911247_g0dwx" fails UUID regex', () => {
    const legacyPrefixedId = 'addr_1794996911247_g0dwx';
    assert.strictEqual(UUID_REGEX.test(legacyPrefixedId), false);
  });

  await t.test('Address ID sanitization safely replaces non-UUID IDs with valid crypto.randomUUID()', () => {
    const legacyAddress = { id: 'addr_1794996911247_g0dwx', name: 'Test User' };
    const safeId = legacyAddress.id && UUID_REGEX.test(legacyAddress.id) ? legacyAddress.id : crypto.randomUUID();
    assert.match(safeId, UUID_REGEX);
    assert.notStrictEqual(safeId, legacyAddress.id);
  });

  await t.test('Valid UUID address ID is preserved during update', () => {
    const existingUuid = 'd3b07384-d113-4040-b611-667ec38433ec';
    const targetId = existingUuid && UUID_REGEX.test(existingUuid) ? existingUuid : crypto.randomUUID();
    assert.strictEqual(targetId, existingUuid);
  });
});

test('Error Message Masking for PostgreSQL Failures', async (t) => {
  await t.test('Masks raw PostgreSQL UUID syntax error', () => {
    const rawError = { message: 'invalid input syntax for type uuid: "addr_1794996911247_g0dwx"' };
    const masked = formatAuthError(rawError);
    assert.strictEqual(masked, 'Unable to process address identifier. Please refresh the page and try again.');
    assert.strictEqual(masked.includes('addr_'), false);
    assert.strictEqual(masked.includes('syntax for type uuid'), false);
  });

  await t.test('Masks PostgreSQL check constraint violation for pincode', () => {
    const rawError = { message: 'new row for relation "user_addresses" violates check constraint "user_addresses_pincode_check"' };
    const masked = formatAuthError(rawError);
    assert.strictEqual(masked, 'Please verify that all fields, including a valid 6-digit postal code, are correctly entered.');
  });

  await t.test('Masks Row-Level Security permission violation', () => {
    const rawError = { message: 'new row violates row-level security policy for table "user_addresses"' };
    const masked = formatAuthError(rawError);
    assert.strictEqual(masked, 'You do not have authorization to modify this address record.');
  });

  await t.test('Masks Foreign Key constraint violation for profiles', () => {
    const rawError = { message: 'insert or update on table "user_addresses" violates foreign key constraint "user_addresses_user_id_fkey"' };
    const masked = formatAuthError(rawError);
    assert.strictEqual(masked, 'User profile could not be verified. Please sign in again.');
  });
});

test('Address Form Validation Rules', async (t) => {
  const phoneRegex = /^[6-9]\d{9}$/;
  const pincodeRegex = /^\d{6}$/;

  await t.test('Indian mobile number validation', () => {
    assert.strictEqual(phoneRegex.test('9876543210'), true);
    assert.strictEqual(phoneRegex.test('8123456789'), true);
    assert.strictEqual(phoneRegex.test('7000000000'), true);
    assert.strictEqual(phoneRegex.test('6111111111'), true);
    // Invalid numbers
    assert.strictEqual(phoneRegex.test('5123456789'), false); // Starts with 5
    assert.strictEqual(phoneRegex.test('987654321'), false); // 9 digits
    assert.strictEqual(phoneRegex.test('98765432100'), false); // 11 digits
    assert.strictEqual(phoneRegex.test('abcdefghij'), false);
  });

  await t.test('Indian PIN code validation', () => {
    assert.strictEqual(pincodeRegex.test('400026'), true); // South Mumbai
    assert.strictEqual(pincodeRegex.test('110001'), true); // Connaught Place Delhi
    assert.strictEqual(pincodeRegex.test('560001'), true); // Bangalore
    // Invalid PIN codes
    assert.strictEqual(pincodeRegex.test('40002'), false); // 5 digits
    assert.strictEqual(pincodeRegex.test('4000266'), false); // 7 digits
    assert.strictEqual(pincodeRegex.test('40002A'), false); // Contains letter
  });

  await t.test('Address category validation', () => {
    const validCategories = ['HOME', 'WORK', 'OTHER'];
    assert.strictEqual(validCategories.includes('HOME'), true);
    assert.strictEqual(validCategories.includes('WORK'), true);
    assert.strictEqual(validCategories.includes('OTHER'), true);
    assert.strictEqual(validCategories.includes('OFFICE'), false);
  });
});
