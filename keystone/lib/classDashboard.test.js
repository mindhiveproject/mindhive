const test = require("node:test");
const assert = require("node:assert/strict");
const {
  BOARD_SELECT,
  STUDY_SELECT,
  readJson,
  loadClassDashboardProjects,
  loadClassDashboardStudies,
  loadStudiesParticipation,
  MAX_PARTICIPATION_STUDIES,
} = require("./classDashboard");

const BOARD = {
  id: "b1",
  title: "Board",
  isMain: true,
  sections: [
    { id: "s1", cards: [{ id: "c1", type: "ACTION_SUBMIT", settings: '{"status":"Completed"}' }] },
  ],
  milestoneStatus: '{"proposal":{"status":"SUBMITTED"}}',
  submitProposalStatus: "SUBMITTED",
  submitProposalOpenForComments: false,
  peerFeedbackStatus: "NOT_STARTED",
  peerFeedbackOpenForComments: false,
  projectReportStatus: "NOT_STARTED",
  projectReportOpenForComments: false,
  usedInClassId: "class1",
  clonedFromId: null,
  collaborators: [{ id: "p1", username: "ana" }],
  study: null,
  reviews: [
    { stage: "INDIVIDUAL", milestone: { key: "proposal" } },
    { stage: "FINAL", milestone: null },
  ],
};

// A caller's context: the class reads run with their access (context.db).
// `readableClasses` are the class ids their Class read filter lets through.
function fakeContext({
  session = { itemId: "teacher" },
  readable = 1,
  boards = [BOARD],
  studies = [],
  readableClasses = [],
  runs = [],
  classStaff = true,
} = {}) {
  // Each run gets a token; it has summary data unless marked `unfinished`.
  const tokenRuns = runs.map((run, i) => ({ token: `t${i}`, ...run }));
  const summaryRows = tokenRuns
    .filter((run) => !run.unfinished)
    .map((run) => ({ metadataId: run.token }));
  const calls = {
    classCount: [],
    classFind: [],
    classStaff: [],
    boards: [],
    studies: [],
    runs: [],
  };
  const context = {
    session,
    db: {
      Class: {
        count: async (args) => {
          calls.classCount.push(args);
          return readable;
        },
        findMany: async (args) => {
          calls.classFind.push(args);
          return args.where.id.in
            .filter((id) => readableClasses.includes(id))
            .map((id) => ({ id }));
        },
      },
    },
    prisma: {
      proposalBoard: {
        findMany: async (args) => {
          calls.boards.push(args);
          return boards;
        },
      },
      study: {
        findMany: async (args) => {
          calls.studies.push(args);
          return studies;
        },
      },
      dataset: {
        findMany: async (args) => {
          calls.runs.push(args);
          return tokenRuns;
        },
      },
      summaryResult: {
        findMany: async () => summaryRows,
      },
      class: {
        count: async (args) => {
          calls.classStaff.push(args);
          return classStaff ? 1 : 0;
        },
      },
    },
    sudo() {
      throw new Error("the class check must not run as sudo");
    },
  };
  return { context, calls };
}

test("signed-out callers are denied without touching the database", async () => {
  const { context, calls } = fakeContext({ session: null });
  await assert.rejects(loadClassDashboardProjects(context, "class1", true), /do not have access/);
  assert.equal(calls.classCount.length, 0);
  assert.equal(calls.boards.length, 0);
});

test("callers who cannot read the class are denied before boards load", async () => {
  const { context, calls } = fakeContext({ readable: 0 });
  await assert.rejects(loadClassDashboardProjects(context, "class1", true), /do not have access/);
  assert.deepEqual(calls.classCount, [{ where: { id: { equals: "class1" } } }]);
  assert.equal(calls.boards.length, 0);
});

test("loads the class's boards in one Prisma call, in the old query's shape", async () => {
  const { context, calls } = fakeContext();
  const [project] = await loadClassDashboardProjects(context, "class1", true);
  assert.deepEqual(calls.boards, [{ where: { usedInClassId: "class1" }, select: BOARD_SELECT }]);
  assert.deepEqual(project.sections, [
    { id: "s1", cards: [{ id: "c1", type: "ACTION_SUBMIT", settings: { status: "Completed" } }] },
  ]);
  assert.deepEqual(project.milestoneStatus, { proposal: { status: "SUBMITTED" } });
  assert.deepEqual(project.usedInClass, { id: "class1" });
  assert.equal(project.clonedFrom, null);
  assert.equal(project.study, null);
  assert.deepEqual(project.reviews, [
    { stage: "INDIVIDUAL", milestone: { key: "proposal" } },
    { stage: "FINAL", milestone: null },
  ]);
  assert.equal("usedInClassId" in project, false);
});

test("readJson parses text only on SQLite, as Keystone does", () => {
  assert.deepEqual(readJson('{"a":1}', true), { a: 1 });
  assert.equal(readJson("not json", true), null);
  assert.equal(readJson(null, true), null);
  // Postgres returns JSON values; a JSON string value stays a string.
  assert.deepEqual(readJson({ a: 1 }, false), { a: 1 });
  assert.equal(readJson('{"a":1}', false), '{"a":1}');
  assert.equal(readJson(undefined, false), null);
});

const STUDIES = [
  {
    id: "st1",
    title: "Sleep",
    authorId: "author1",
    classes: [
      { id: "class1", title: "Mine" },
      { id: "other", title: "Someone else's" },
    ],
    collaborators: [{ id: "p1", username: "ana" }],
  },
  {
    id: "st2",
    title: "Memory",
    authorId: "author2",
    classes: [{ id: "class1", title: "Mine" }],
    collaborators: [],
  },
];

const NO_PARTICIPATION = {
  real: 0,
  realGuests: 0,
  test: 0,
  testGuests: 0,
  included: 0,
  includedReal: 0,
  includedTest: 0,
};

test("studies: lists only the classes the caller may read, checked once", async () => {
  const { context, calls } = fakeContext({
    studies: STUDIES,
    readableClasses: ["class1"],
  });
  const studies = await loadClassDashboardStudies(context, "class1");
  assert.deepEqual(calls.studies, [
    { where: { classes: { some: { id: "class1" } } }, select: STUDY_SELECT },
  ]);
  assert.deepEqual(calls.classFind, [{ where: { id: { in: ["class1", "other"] } } }]);
  assert.deepEqual(studies, [
    {
      id: "st1",
      title: "Sleep",
      classes: [{ id: "class1", title: "Mine" }],
      collaborators: [{ id: "p1", username: "ana" }],
      participation: NO_PARTICIPATION,
    },
    {
      id: "st2",
      title: "Memory",
      classes: [{ id: "class1", title: "Mine" }],
      collaborators: [],
      participation: NO_PARTICIPATION,
    },
  ]);
});

test("studies: participants split into real and test from recorded runs", async () => {
  const run = (over) => ({
    studyId: "st1",
    profileId: null,
    guestId: null,
    studyStatus: "COLLECTING_DATA",
    isIncluded: false,
    ...over,
  });
  const { context, calls } = fakeContext({
    studies: STUDIES,
    readableClasses: ["class1"],
    runs: [
      // Real: an outside account during collection, included, run twice.
      run({ profileId: "s1", isIncluded: true }),
      run({ profileId: "s1", studyStatus: "WORKING" }),
      // Real guest.
      run({ guestId: "g1" }),
      // Test: the collaborator and the author, even during collection.
      run({ profileId: "p1" }),
      run({ profileId: "author1" }),
      // Test: an outside guest before collection started.
      run({ guestId: "g2", studyStatus: "WORKING" }),
      // Another study's run doesn't leak into st1.
      run({ studyId: "st2", profileId: "s1", studyStatus: "REVIEWED" }),
    ],
  });
  const studies = await loadClassDashboardStudies(context, "class1");
  assert.deepEqual(calls.runs[0].where, { studyId: { in: ["st1", "st2"] } });
  assert.deepEqual(studies[0].participation, {
    real: 2,
    realGuests: 1,
    test: 3,
    testGuests: 1,
    included: 1,
    includedReal: 1,
    includedTest: 0,
  });
  assert.deepEqual(studies[1].participation, {
    ...NO_PARTICIPATION,
    test: 1,
  });
});

test("studies: only finished runs make someone a participant or included", async () => {
  const run = (over) => ({
    studyId: "st1",
    profileId: null,
    guestId: null,
    studyStatus: "COLLECTING_DATA",
    isIncluded: false,
    ...over,
  });
  const { context } = fakeContext({
    studies: STUDIES,
    readableClasses: ["class1"],
    runs: [
      // Opened a block, never finished it, even though it was ticked.
      run({ profileId: "s1", isIncluded: true, unfinished: true }),
      // Finished one block (not ticked) and left another unfinished but ticked.
      run({ profileId: "s2" }),
      run({ profileId: "s2", isIncluded: true, unfinished: true }),
      // A guest who only opened a block.
      run({ guestId: "g1", unfinished: true }),
    ],
  });
  const [st1] = await loadClassDashboardStudies(context, "class1");
  assert.deepEqual(st1.participation, { ...NO_PARTICIPATION, real: 1 });
});

test("studies: ticked test runs count as included but not as real data", async () => {
  const run = (over) => ({
    studyId: "st1",
    profileId: null,
    guestId: null,
    studyStatus: "COLLECTING_DATA",
    isIncluded: false,
    ...over,
  });
  const { context } = fakeContext({
    studies: STUDIES,
    readableClasses: ["class1"],
    runs: [
      // The author's ticked trial run and a ticked run before collection.
      run({ profileId: "author1", isIncluded: true }),
      run({ guestId: "g1", studyStatus: "WORKING", isIncluded: true }),
      // A real participant whose only ticked block was before collection
      // still counts as real and in data.
      run({ profileId: "s1" }),
      run({ profileId: "s1", studyStatus: "WORKING", isIncluded: true }),
    ],
  });
  const [st1] = await loadClassDashboardStudies(context, "class1");
  assert.deepEqual(st1.participation, {
    ...NO_PARTICIPATION,
    real: 1,
    test: 2,
    testGuests: 1,
    included: 3,
    includedReal: 1,
    includedTest: 2,
  });
});

test("studies: only class staff and admins get test and inclusion numbers", async () => {
  const runs = [
    { studyId: "st1", profileId: "s1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: true },
    { studyId: "st1", profileId: "author1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: false },
  ];
  const student = fakeContext({
    session: { itemId: "student" },
    studies: STUDIES,
    readableClasses: ["class1"],
    runs,
    classStaff: false,
  });
  const [st1] = await loadClassDashboardStudies(student.context, "class1");
  assert.deepEqual(st1.participation, { real: 1, realGuests: 0 });
  assert.deepEqual(student.calls.classStaff, [
    {
      where: {
        id: "class1",
        OR: [
          { creator: { id: "student" } },
          { teachingTeam: { some: { id: "student" } } },
          { mentors: { some: { id: "student" } } },
        ],
      },
    },
  ]);

  const admin = fakeContext({
    studies: STUDIES,
    readableClasses: ["class1"],
    runs,
    classStaff: false,
  });
  const [adminSt1] = await loadClassDashboardStudies(admin.context, "class1", { isAdmin: true });
  assert.equal(adminSt1.participation.test, 1);
  assert.equal(adminSt1.participation.includedReal, 1);
  assert.equal(admin.calls.classStaff.length, 0);
});

test("studies: denied callers get no study data", async () => {
  const { context, calls } = fakeContext({ readable: 0, studies: STUDIES });
  await assert.rejects(loadClassDashboardStudies(context, "class1"), /do not have access/);
  assert.equal(calls.studies.length, 0);
  assert.equal(calls.classFind.length, 0);
});

test("studies: no class lookup when the class has no studies", async () => {
  const { context, calls } = fakeContext({ studies: [] });
  assert.deepEqual(await loadClassDashboardStudies(context, "class1"), []);
  assert.equal(calls.classFind.length, 0);
  assert.equal(calls.runs.length, 0);
});

test("studiesParticipation: counts only readable studies, with every run", async () => {
  const { context, calls } = fakeContext({
    studies: [STUDIES[0]],
    runs: [
      { studyId: "st1", profileId: "s1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: true },
      { studyId: "st1", profileId: "s1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: false },
      { studyId: "st1", profileId: "author1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: false },
    ],
  });
  context.db.Study = {
    findMany: async (args) => args.where.id.in.filter((id) => id === "st1").map((id) => ({ id })),
  };
  const { studies: totals, skipped } = await loadStudiesParticipation(context, ["st1", "secret"], { isAdmin: true });
  assert.equal(skipped, 0);
  assert.deepEqual(Object.keys(totals), ["st1"]);
  assert.deepEqual(calls.runs[0].where, { studyId: { in: ["st1"] } });
  assert.deepEqual(totals.st1, { ...NO_PARTICIPATION, real: 1, test: 1, included: 1, includedReal: 1 });
});

test("studiesParticipation: signed-out callers are refused", async () => {
  const { context } = fakeContext({ session: null });
  await assert.rejects(loadStudiesParticipation(context, ["st1"]), /signed in/);
});

test("studiesParticipation: ids past the cap are reported as skipped", async () => {
  const { context, calls } = fakeContext({ studies: [] });
  context.db.Study = { findMany: async () => [] };
  const ids = Array.from({ length: MAX_PARTICIPATION_STUDIES + 3 }, (_, i) => `st${i}`);
  const result = await loadStudiesParticipation(context, ids);
  assert.equal(MAX_PARTICIPATION_STUDIES, 1000);
  assert.equal(result.skipped, 3);
  assert.deepEqual(result.studies, {});
  assert.equal(calls.runs.length, 0);
});

// Readable st1 with one real and one test participant; `staff` says whether
// the caller teaches, co-teaches or mentors one of its classes.
function participationContext({ staff }) {
  const { context, calls } = fakeContext({
    session: { itemId: "viewer" },
    runs: [
      { studyId: "st1", profileId: "s1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: true },
      { studyId: "st1", profileId: "author1", guestId: null, studyStatus: "COLLECTING_DATA", isIncluded: false },
    ],
  });
  context.db.Study = { findMany: async () => [{ id: "st1" }] };
  context.prisma.study.findMany = async (args) => {
    calls.studies.push(args);
    if (args.where.classes) return staff ? [{ id: "st1" }] : [];
    return [STUDIES[0]];
  };
  return { context, calls };
}

test("studiesParticipation: class staff see test numbers", async () => {
  const { context, calls } = participationContext({ staff: true });
  const { studies } = await loadStudiesParticipation(context, ["st1"]);
  assert.deepEqual(studies.st1, { ...NO_PARTICIPATION, real: 1, test: 1, included: 1, includedReal: 1 });
  const staffQuery = calls.studies.find((args) => args.where.classes);
  assert.deepEqual(staffQuery.where.classes.some.OR, [
    { creator: { id: "viewer" } },
    { teachingTeam: { some: { id: "viewer" } } },
    { mentors: { some: { id: "viewer" } } },
  ]);
});

test("studiesParticipation: everyone else sees real participants only", async () => {
  const { context } = participationContext({ staff: false });
  const { studies } = await loadStudiesParticipation(context, ["st1"]);
  assert.deepEqual(studies.st1, { real: 1, realGuests: 0 });
});
