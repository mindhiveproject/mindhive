const test = require('node:test');
const assert = require('node:assert/strict');
const {
  readPreviousEntries,
  appendPreviousEntry,
  latestPreviousEntry,
  flattenPreviousEntries,
} = require('./previousEntriesShape');

const proposal = { id: 'm1', key: 'SUBMITTED_AS_PROPOSAL', title: 'Proposal' };
const report = { id: 'm2', key: 'PROJECT_REPORT', title: 'Report' };

const oldShape = {
  previousEntries: {
    SUBMITTED_AS_PROPOSAL: {
      milestoneId: 'm1',
      title: 'Proposal',
      content: '<p>v1</p>',
      submittedAt: '2026-10-20T10:00:00.000Z',
    },
  },
};

test('empty, missing and malformed values read as no entries', () => {
  assert.deepEqual(readPreviousEntries(undefined), {});
  assert.deepEqual(readPreviousEntries({}), {});
  assert.deepEqual(readPreviousEntries({ previousEntries: null }), {});
  assert.deepEqual(readPreviousEntries({ previousEntries: [] }), {});
  assert.deepEqual(readPreviousEntries({ previousEntries: 'not json' }), {});
  assert.deepEqual(
    readPreviousEntries({ previousEntries: { A: null, B: [null, 3] } }),
    {}
  );
});

test('old object-per-key shape reads as a one-attempt list', () => {
  assert.deepEqual(readPreviousEntries(oldShape), {
    SUBMITTED_AS_PROPOSAL: [oldShape.previousEntries.SUBMITTED_AS_PROPOSAL],
  });
});

test('JSON stored as a string is parsed', () => {
  const card = { previousEntries: JSON.stringify(oldShape.previousEntries) };
  assert.equal(readPreviousEntries(card).SUBMITTED_AS_PROPOSAL.length, 1);
});

test('mixed shapes: lists are sorted oldest first, objects wrapped', () => {
  const card = {
    previousEntries: {
      A: [
        { content: 'second', submittedAt: '2026-12-02T00:00:00.000Z' },
        { content: 'first', submittedAt: '2026-12-01T00:00:00.000Z' },
      ],
      B: { content: 'only', submittedAt: '2026-11-01T00:00:00.000Z' },
    },
  };
  const read = readPreviousEntries(card);
  assert.deepEqual(read.A.map((e) => e.content), ['first', 'second']);
  assert.deepEqual(read.B.map((e) => e.content), ['only']);
});

test('append keeps the earlier attempt and converts the old shape', () => {
  const next = appendPreviousEntry(oldShape, proposal, '<p>v2</p>', {
    now: '2026-12-06T10:00:00.000Z',
    actor: { id: 's1', username: 'student', email: 'not-kept' },
  });
  assert.ok(Array.isArray(next.SUBMITTED_AS_PROPOSAL));
  assert.deepEqual(next.SUBMITTED_AS_PROPOSAL, [
    oldShape.previousEntries.SUBMITTED_AS_PROPOSAL,
    {
      milestoneId: 'm1',
      title: 'Proposal',
      content: '<p>v2</p>',
      submittedAt: '2026-12-06T10:00:00.000Z',
      submittedBy: { id: 's1', username: 'student' },
    },
  ]);
});

test('append to another milestone leaves the first one alone', () => {
  const next = appendPreviousEntry(oldShape, report, 'r', {
    now: '2026-12-06T10:00:00.000Z',
    setByTeacher: true,
  });
  assert.equal(next.SUBMITTED_AS_PROPOSAL.length, 1);
  assert.deepEqual(next.PROJECT_REPORT, [
    {
      milestoneId: 'm2',
      title: 'Report',
      content: 'r',
      submittedAt: '2026-12-06T10:00:00.000Z',
      setByTeacher: true,
    },
  ]);
});

test('append without a milestone key changes nothing', () => {
  assert.deepEqual(appendPreviousEntry(oldShape, {}, 'x'), readPreviousEntries(oldShape));
});

test('append does not mutate the card', () => {
  const card = JSON.parse(JSON.stringify(oldShape));
  appendPreviousEntry(card, proposal, 'v2');
  assert.deepEqual(card, oldShape);
});

test('latest attempt per milestone key', () => {
  const card = {
    previousEntries: appendPreviousEntry(oldShape, proposal, 'v2', {
      now: '2026-12-06T10:00:00.000Z',
    }),
  };
  assert.equal(latestPreviousEntry(card, 'SUBMITTED_AS_PROPOSAL').content, 'v2');
  assert.equal(latestPreviousEntry(oldShape, 'SUBMITTED_AS_PROPOSAL').content, '<p>v1</p>');
  assert.equal(latestPreviousEntry(card, 'PROJECT_REPORT'), null);
});

test('flatten lists every attempt, numbered, oldest first, unique keys', () => {
  let entries = appendPreviousEntry(oldShape, report, 'r1', {
    now: '2026-11-01T00:00:00.000Z',
  });
  entries = appendPreviousEntry({ previousEntries: entries }, proposal, 'v2', {
    now: '2026-12-06T00:00:00.000Z',
  });
  const rows = flattenPreviousEntries({ previousEntries: entries });
  assert.deepEqual(
    rows.map(({ key, attempt, attemptCount, entryKey, content }) => ({
      key,
      attempt,
      attemptCount,
      entryKey,
      content,
    })),
    [
      { key: 'SUBMITTED_AS_PROPOSAL', attempt: 1, attemptCount: 2, entryKey: 'SUBMITTED_AS_PROPOSAL#1', content: '<p>v1</p>' },
      { key: 'PROJECT_REPORT', attempt: 1, attemptCount: 1, entryKey: 'PROJECT_REPORT#1', content: 'r1' },
      { key: 'SUBMITTED_AS_PROPOSAL', attempt: 2, attemptCount: 2, entryKey: 'SUBMITTED_AS_PROPOSAL#2', content: 'v2' },
    ]
  );
});
