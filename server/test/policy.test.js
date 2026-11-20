import test from 'node:test';
import assert from 'node:assert/strict';
import { canStartPaidRepair, canTransitionService, hasAnyRole, isValidServiceImage } from '../src/domain/shared.js';

test('authorization accepts any granted role and rejects missing roles', () => {
  assert.equal(hasAnyRole(['customer', 'seller'], ['seller', 'admin']), true);
  assert.equal(hasAnyRole(['customer'], ['seller', 'admin']), false);
  assert.equal(hasAnyRole([], ['customer']), false);
});

test('service status policy permits only the documented forward transitions', () => {
  assert.equal(canTransitionService('requested', 'confirmed'), true);
  assert.equal(canTransitionService('confirmed', 'awaiting_approval'), true);
  assert.equal(canTransitionService('approved', 'in_progress'), true);
  assert.equal(canTransitionService('requested', 'in_progress'), false);
  assert.equal(canTransitionService('completed', 'in_progress'), false);
  assert.equal(canTransitionService('delivered', 'delivered'), false);
});

test('paid work requires approval of a current quote', () => {
  assert.equal(canStartPaidRepair({ quoteApproved: false, approvedQuoteId: 'quote-1' }), false);
  assert.equal(canStartPaidRepair({ quoteApproved: true, approvedQuoteId: null }), false);
  assert.equal(canStartPaidRepair({ quoteApproved: true, approvedQuoteId: 'quote-1' }), true);
});

test('service image validation checks supported MIME signatures and size', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64');
  const fake = Buffer.from('not-an-image').toString('base64');
  const oversized = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(200 * 1024)]).toString('base64');
  assert.equal(isValidServiceImage(`data:image/png;base64,${png}`), true);
  assert.equal(isValidServiceImage(`data:image/png;base64,${fake}`), false);
  assert.equal(isValidServiceImage(`data:image/png;base64,${oversized}`), false);
  assert.equal(isValidServiceImage(`data:image/svg+xml;base64,${png}`), false);
});
