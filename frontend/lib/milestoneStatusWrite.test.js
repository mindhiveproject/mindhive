const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDualWriteUpdate } = require('./milestoneStatusWrite');

const milestone = { key: 'SUBMITTED_AS_PROPOSAL' };
const teacher = { id: 't1', username: 'teacher' };
const student = { id: 's1', username: 'student', email: 'not-stamped' };
const NOW = '2026-12-06T10:00:00.000Z';
const LATER = '2026-12-07T10:00:00.000Z';

const entryAfter = (status, previous, actor = student, now = NOW, open = true) =>
  buildDualWriteUpdate(
    milestone,
    { status, openForComments: open },
    previous ? { [milestone.key]: previous } : {},
    { actor, now }
  ).milestoneStatus[milestone.key];

test('entering SUBMITTED stamps who and when', () => {
  assert.deepEqual(entryAfter('SUBMITTED', { status: 'IN_PROGRESS' }), {
    status: 'SUBMITTED',
    openForComments: true,
    submittedBy: { id: 's1', username: 'student' },
    submittedAt: NOW,
  });
  assert.equal(entryAfter('SUBMITTED', null).submittedAt, NOW);
});

test('toggling comments on a submitted milestone keeps the stamp', () => {
  const submitted = entryAfter('SUBMITTED', { status: 'NOT_STARTED' });
  const toggled = entryAfter('SUBMITTED', submitted, teacher, LATER, false);
  assert.equal(toggled.openForComments, false);
  assert.deepEqual(toggled.submittedBy, { id: 's1', username: 'student' });
  assert.equal(toggled.submittedAt, NOW);
});

test('finishing keeps submitted and stamps finished; resuming drops finished', () => {
  const submitted = entryAfter('SUBMITTED', { status: 'IN_PROGRESS' });
  const finished = entryAfter('FINISHED', submitted, teacher, LATER);
  assert.equal(finished.submittedAt, NOW);
  assert.deepEqual(finished.finishedBy, { id: 't1', username: 'teacher' });
  assert.equal(finished.finishedAt, LATER);

  const resumed = entryAfter('SUBMITTED', finished, teacher, LATER);
  assert.equal(resumed.submittedAt, NOW);
  assert.equal('finishedBy' in resumed, false);
  assert.equal('finishedAt' in resumed, false);
});

test('reopening drops the stamps; resubmitting stamps afresh', () => {
  const submitted = entryAfter('SUBMITTED', { status: 'IN_PROGRESS' });
  for (const status of ['IN_PROGRESS', 'NOT_STARTED']) {
    const reopened = entryAfter(status, submitted, teacher, LATER, false);
    assert.deepEqual(reopened, { status, openForComments: false }, status);
  }
  const reopened = entryAfter('IN_PROGRESS', submitted, teacher, LATER, false);
  const again = entryAfter('SUBMITTED', reopened, student, LATER);
  assert.equal(again.submittedAt, LATER);
});

test('other milestones and legacy columns are left as they were', () => {
  const other = { status: 'SUBMITTED', submittedAt: 'x' };
  const patch = buildDualWriteUpdate(
    { ...milestone, legacyBoardStatusField: 'submitProposalStatus' },
    { status: 'SUBMITTED', openForComments: true },
    { PEER_REVIEW: other },
    { actor: student, now: NOW }
  );
  assert.equal(patch.milestoneStatus.PEER_REVIEW, other);
  assert.equal(patch.submitProposalStatus, 'SUBMITTED');
});

test('no actor, no stamp', () => {
  const entry = entryAfter('SUBMITTED', { status: 'IN_PROGRESS' }, null);
  assert.deepEqual(entry, { status: 'SUBMITTED', openForComments: true });
});
