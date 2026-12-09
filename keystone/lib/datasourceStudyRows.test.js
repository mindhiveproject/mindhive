const test = require("node:test");
const assert = require("node:assert/strict");
const {
  loadDatasourceStudyRows,
  shapeSummaryRow,
  countRuns,
} = require("./datasourceStudyRows");

// `readable` is what the caller's own Datasource read returns (null when the
// dataset read rule hides it); sudo reads return the study and its results.
function fakeContext({
  readable,
  study,
  summaries = [],
  profiles = [],
  guests = [],
  signedIn = true,
  // The study's runs; by default the fixture study's `datasets`, all ticked
  // and all with summary data.
  runs = (study?.datasets || []).map((d) => ({
    token: d.token,
    isIncluded: true,
    profileId: "p1",
  })),
  summaryTokens = runs.map((run) => run.token),
}) {
  const calls = { summaryWhere: null, summaryQuery: null, profileWhere: null };
  return {
    calls,
    session: signedIn ? { itemId: "viewer" } : undefined,
    prisma: {
      dataset: { findMany: async () => runs },
      summaryResult: {
        findMany: async () =>
          summaryTokens.map((metadataId) => ({ metadataId })),
      },
      profile: {
        findMany: async ({ where }) => {
          calls.profileWhere = where;
          return profiles.filter((p) => where.id.in.includes(p.id));
        },
      },
      guest: {
        findMany: async ({ where }) =>
          guests.filter((g) => where.id.in.includes(g.id)),
      },
    },
    query: {
      Datasource: { findOne: async () => readable },
    },
    sudo: () => ({
      query: {
        Study: { findOne: async () => study },
        SummaryResult: {
          findMany: async ({ where, query }) => {
            calls.summaryWhere = where;
            calls.summaryQuery = query;
            return summaries;
          },
        },
      },
    }),
  };
}

const study = {
  id: "st1",
  flow: [{ type: "my-node", testId: "t1" }],
  datasets: [{ token: "run-1" }],
  dataSourceRecords: [
    { profile: { publicId: "p-1" }, guest: null, steps: [{ stepId: "n1" }] },
  ],
};

const summary = {
  metadataId: "run-1",
  testVersion: "t1",
  type: "USER",
  data: { rt: 420 },
  user: {
    id: "internal-profile-id",
    publicId: "p-1",
    publicReadableId: "brave-otter",
    studiesInfo: { st1: { consent: "yes" } },
    studentIn: [{ code: "CLASS1", id: "class-internal" }],
  },
  guest: null,
  task: { title: "Stroop" },
};

test("no rows for anonymous callers", async () => {
  const context = fakeContext({ signedIn: false, readable: {}, study });
  assert.equal(await loadDatasourceStudyRows(context, "ds1"), null);
});

test("no rows when the dataset read rule hides the dataset", async () => {
  const context = fakeContext({ readable: null, study });
  assert.equal(await loadDatasourceStudyRows(context, "ds1"), null);
});

test("no rows for datasets that do not read a study", async () => {
  const uploaded = { id: "ds1", dataOrigin: "UPLOADED", study: { id: "st1" } };
  assert.equal(
    await loadDatasourceStudyRows(fakeContext({ readable: uploaded, study }), "ds1"),
    null
  );
  const noStudy = { id: "ds1", dataOrigin: "STUDY", study: null };
  assert.equal(
    await loadDatasourceStudyRows(fakeContext({ readable: noStudy, study }), "ds1"),
    null
  );
});

test("a readable study dataset returns included rows only", async () => {
  const context = fakeContext({
    readable: { id: "ds1", dataOrigin: "STUDY", study: { id: "st1" } },
    study,
    summaries: [summary],
  });
  const rows = await loadDatasourceStudyRows(context, "ds1");
  assert.deepEqual(context.calls.summaryWhere, {
    study: { id: { equals: "st1" } },
    metadataId: { in: ["run-1"] },
  });
  assert.equal(rows.includedCount, 1);
  assert.equal(rows.summaryResults.length, 1);
  assert.deepEqual(rows.flow, study.flow);
  assert.deepEqual(rows.dataSourceRecords, [
    { profile: { publicId: "p-1" }, guest: null, steps: [{ stepId: "n1" }] },
  ]);
});

test("nothing is read when no run is included", async () => {
  const context = fakeContext({
    readable: { id: "ds1", dataOrigin: "TEMPLATE", study: { id: "st1" } },
    study: { ...study, datasets: [] },
  });
  const rows = await loadDatasourceStudyRows(context, "ds1");
  assert.equal(rows.includedCount, 0);
  assert.deepEqual(rows.summaryResults, []);
  assert.equal(context.calls.summaryWhere, null);
});

test("rows carry public ids only, no internal ids or participant info", () => {
  const row = shapeSummaryRow(summary);
  assert.deepEqual(row, {
    metadataId: "run-1",
    testVersion: "t1",
    type: "USER",
    user: {
      publicId: "p-1",
      publicReadableId: "brave-otter",
      studentIn: [{ code: "CLASS1" }],
    },
    guest: null,
    branch: null,
    task: { title: "Stroop" },
    data: { rt: 420 },
  });
  const text = JSON.stringify(row);
  assert.ok(!text.includes("internal-profile-id"));
  assert.ok(!text.includes("consent"));
  assert.ok(!text.includes("class-internal"));
});

test("class codes are looked up once for all participants, not per row", async () => {
  const { studentIn, ...userWithoutClasses } = summary.user;
  const other = {
    ...summary,
    metadataId: "run-1",
    user: { ...userWithoutClasses, id: "other-profile", publicId: "p-2" },
  };
  const context = fakeContext({
    readable: { id: "ds1", dataOrigin: "STUDY", study: { id: "st1" } },
    study,
    summaries: [{ ...summary, user: userWithoutClasses }, other, { ...other }],
    profiles: [
      { id: "internal-profile-id", studentIn: [{ code: "CLASS1" }] },
      { id: "other-profile", studentIn: [] },
    ],
  });
  const rows = await loadDatasourceStudyRows(context, "ds1");
  assert.ok(!/studentIn/.test(context.calls.summaryQuery));
  assert.deepEqual(context.calls.profileWhere, {
    id: { in: ["internal-profile-id", "other-profile"] },
  });
  assert.deepEqual(
    rows.summaryResults.map((r) => r.user.studentIn),
    [[{ code: "CLASS1" }], [], []]
  );
  assert.ok(!JSON.stringify(rows).includes("internal-profile-id"));
});

test("rows carry the conditional branches the participant followed, not the path", async () => {
  const path = [
    { type: "registration" },
    { id: "survey", type: "task", routingValues: { games: "Yes" } },
    { id: "r", type: "routing", branchName: "gamers", branchLabel: "Gamers" },
    { id: "d", type: "branching", conditionName: "c1", conditionLabel: "A" },
    { type: "end" },
  ];
  const guestRow = {
    ...summary,
    type: "GUEST",
    user: null,
    guest: { id: "internal-guest-id", publicId: "g-1", publicReadableId: "calm-fox" },
  };
  const context = fakeContext({
    readable: { id: "ds1", dataOrigin: "STUDY", study: { id: "st1" } },
    study,
    summaries: [summary, guestRow],
    profiles: [
      {
        id: "internal-profile-id",
        studentIn: [],
        studiesInfo: { st1: { info: { path } }, other: { info: { path: [] } } },
      },
    ],
    // stored as text on SQLite
    guests: [
      {
        id: "internal-guest-id",
        studiesInfo: JSON.stringify({ st1: { info: { path: path.slice(0, 2) } } }),
      },
    ],
  });
  const rows = await loadDatasourceStudyRows(context, "ds1");
  assert.deepEqual(
    rows.summaryResults.map((r) => r.branch),
    ["Gamers", null]
  );
  const text = JSON.stringify(rows);
  assert.ok(!text.includes("routingValues"));
  assert.ok(!text.includes("internal-guest-id"));
  assert.ok(!text.includes("conditionLabel"));
});

test("a ticked block without summary data is not served or counted", async () => {
  const context = fakeContext({
    readable: { id: "ds1", dataOrigin: "STUDY", study: { id: "st1" } },
    study,
    runs: [
      { token: "done", isIncluded: true, profileId: "p1" },
      { token: "opened", isIncluded: true, profileId: "p1" },
    ],
    summaryTokens: ["done"],
  });
  const rows = await loadDatasourceStudyRows(context, "ds1");
  assert.equal(rows.includedCount, 1);
  assert.deepEqual(context.calls.summaryWhere.metadataId, { in: ["done"] });
  assert.equal(rows.counts.unfinishedTicked, 1);
});

test("participants in different conditions are not counted as missing blocks", () => {
  const counts = countRuns(
    [
      { token: "m1", isIncluded: true, guestId: "g1", taskId: "MUSIC" },
      { token: "s1", isIncluded: true, guestId: "g2", taskId: "SILENCE" },
    ],
    new Set(["m1", "s1"])
  );
  assert.equal(counts.participantsWithGaps, 0);
});

test("banner totals: participants, blocks, and people missing a task", () => {
  const run = (over) => ({ isIncluded: true, profileId: null, guestId: null, ...over });
  const counts = countRuns(
    [
      // p1 did both tasks, one of them twice.
      run({ token: "a1", profileId: "p1", taskId: "A" }),
      run({ token: "a2", profileId: "p1", taskId: "A" }),
      run({ token: "b1", profileId: "p1", taskId: "B" }),
      // g1 only did task A: B shows as NA.
      run({ token: "a3", guestId: "g1", taskId: "A" }),
      // p2 finished A but nobody ticked it; ticked B never finished.
      run({ token: "a4", profileId: "p2", taskId: "A", isIncluded: false }),
      run({ token: "b2", profileId: "p2", taskId: "B" }),
    ],
    new Set(["a1", "a2", "b1", "a3", "a4"])
  );
  assert.deepEqual(counts, {
    participants: 2,
    includedBlocks: 4,
    excludedBlocks: 1,
    unfinishedTicked: 1,
    participantsWithGaps: 1,
  });
});
