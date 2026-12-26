import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PasswordResetStore } from './passwordResetStore.ts';

describe('PasswordResetStore', () => {
  it('issues and consumes a valid single-use reset token', () => {
    const store = new PasswordResetStore(30 * 60 * 1000);
    const now = 1_000_000;
    const { token, expiresInSeconds } = store.issue('u-1', 'User@School.org', now);

    assert.ok(token.length >= 20);
    assert.equal(expiresInSeconds, 1800);

    const first = store.consume(token, now + 1000);
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.uid, 'u-1');
      assert.equal(first.email, 'user@school.org');
    }

    // Second use must be rejected
    const second = store.consume(token, now + 2000);
    assert.equal(second.ok, false);
  });

  it('invalidates prior tokens when issuing a new token for the same user', () => {
    const store = new PasswordResetStore(30 * 60 * 1000);
    const now = 1_000_000;
    const first = store.issue('u-1', 'a@school.org', now);
    const second = store.issue('u-1', 'a@school.org', now + 5000);

    assert.equal(store.consume(first.token, now + 6000).ok, false);
    assert.equal(store.consume(second.token, now + 6000).ok, true);
  });

  it('rejects expired and malformed reset tokens', () => {
    const store = new PasswordResetStore(1000);
    const now = 1_000_000;
    const issued = store.issue('u-2', 'b@school.org', now);

    assert.equal(store.consume('short', now + 10).ok, false);
    assert.equal(store.consume('x'.repeat(32), now + 10).ok, false);
    assert.equal(store.consume(issued.token, now + 1001).ok, false);
  });
});
