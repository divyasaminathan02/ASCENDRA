import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyModerationDecision,
  serializeExperience,
} from '../src/services/experiences.service.js';

test('serializeExperience hides author identity for anonymous posts from peers', () => {
  const exp = {
    _id: 'exp1',
    authorId: { _id: 'userA', name: 'Aarav', role: 'student' },
    isAnonymous: true,
    isVerifiedPost: false,
    verificationStatus: 'approved',
    upvotes: ['userB'],
    bookmarks: [],
    comments: [],
    reports: [],
  };

  const forPeer = serializeExperience(exp, { _id: 'userB', role: 'student' });
  assert.equal(forPeer.author.name, 'Anonymous Student');
  assert.equal(forPeer.author.id, null);
  assert.equal(forPeer.hasUpvoted, true);

  const forAdmin = serializeExperience(exp, { _id: 'admin1', role: 'admin' });
  assert.equal(forAdmin.author.name, 'Aarav');
});

test('applyModerationDecision grants verified alumni badge only when approved for alumni', () => {
  const alumniExp = {
    authorId: { role: 'alumni' },
    companyName: 'Nimbus',
    role: 'SDE',
    verificationStatus: 'pending',
    isVerifiedPost: false,
  };

  applyModerationDecision({
    experience: alumniExp,
    action: 'approve',
    moderatorId: 'admin1',
    reason: 'Verified graduation record',
  });

  assert.equal(alumniExp.verificationStatus, 'approved');
  assert.equal(alumniExp.isVerifiedPost, true);
  assert.equal(alumniExp.moderationNote, 'Verified graduation record');

  const studentExp = {
    authorId: { role: 'student' },
    verificationStatus: 'pending',
    isVerifiedPost: false,
  };
  applyModerationDecision({
    experience: studentExp,
    action: 'approve',
    moderatorId: 'admin1',
  });
  assert.equal(studentExp.verificationStatus, 'approved');
  assert.equal(studentExp.isVerifiedPost, false);
});
