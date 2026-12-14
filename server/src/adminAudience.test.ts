import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditAudience } from '@/services/admin.service.js';

const config = { reviewEmail: 'demo@mindkeep.cloud', adminEmails: ['owner@example.com'] };

test('the store review account is marked as review', () => {
  assert.equal(auditAudience({ email: 'Demo@Mindkeep.cloud', role: 'USER', betaTester: false }, null, config), 'review');
});

test('admins, admin emails and beta testers are the team', () => {
  assert.equal(auditAudience({ email: 'a@b.c', role: 'ADMIN', betaTester: false }, null, config), 'team');
  assert.equal(auditAudience({ email: 'owner@example.com', role: 'USER', betaTester: false }, null, config), 'team');
  assert.equal(auditAudience({ email: 'x@y.z', role: 'USER', betaTester: true }, null, config), 'team');
});

test('everyone else is a real user', () => {
  assert.equal(auditAudience({ email: 'person@gmail.com', role: 'USER', betaTester: false }, 'gmail.com', config), 'user');
  assert.equal(auditAudience(null, 'gmail.com', config), 'user');
  assert.equal(auditAudience(null, null, config), 'user');
});

test('an anonymous step from the review domain counts as review', () => {
  assert.equal(auditAudience(null, 'mindkeep.cloud', config), 'review');
  assert.equal(auditAudience(null, 'mindkeep.cloud', { adminEmails: [] }), 'user');
});
