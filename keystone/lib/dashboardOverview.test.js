const test = require("node:test");
const assert = require("node:assert/strict");
const {
  BOARD_STAGES,
  milestoneState,
  boardStage,
  countStages,
  loadDashboardOverview,
} = require("./dashboardOverview");

const board = (milestoneStatus, extra = {}) => ({
  milestoneStatus,
  submitProposalStatus: "NOT_STARTED",
  submitProposalOpenForComments: false,
  peerFeedbackStatus: "NOT_STARTED",
  peerFeedbackOpenForComments: false,
  projectReportStatus: "NOT_STARTED",
  projectReportOpenForComments: false,
  study: null,
  ...extra,
});

test("milestoneState reads milestoneStatus, then the legacy columns", () => {
  const stored = board({ peer_review: { status: "SUBMITTED", openForComments: true } });
  assert.deepEqual(milestoneState(stored, "peer_review"), { status: "SUBMITTED", open: true });

  const legacy = board(null, { projectReportStatus: "IN_PROGRESS", projectReportOpenForComments: true });
  assert.deepEqual(milestoneState(legacy, "project_report"), { status: "IN_PROGRESS", open: true });

  assert.deepEqual(milestoneState(board(null), "custom_step"), { status: "NOT_STARTED", open: false });
});

test("milestoneState parses milestoneStatus stored as text (SQLite)", () => {
  const text = board('{"submitted_as_proposal":{"status":"FINISHED"}}');
  assert.equal(milestoneState(text, "submitted_as_proposal", true).status, "FINISHED");
});

test("milestoneState takes data collection from the study", () => {
  const collecting = board(
    { data_collection: { status: "FINISHED" } },
    { study: { dataCollectionStatus: "SUBMITTED", dataCollectionOpenForParticipation: true } }
  );
  assert.deepEqual(milestoneState(collecting, "data_collection"), { status: "SUBMITTED", open: true });
  // Designing is not yet a step taken.
  const designing = board(null, { study: { dataCollectionStatus: "IN_PROGRESS" } });
  assert.equal(milestoneState(designing, "data_collection").status, "NOT_STARTED");
});

test("boardStage walks the research cycle", () => {
  const at = (statuses, study = null) => boardStage(board(statuses, { study }));
  assert.deepEqual(at({}), { stage: "proposal", waitingFor: null });
  assert.deepEqual(at({ submitted_as_proposal: { status: "IN_PROGRESS" } }), {
    stage: "proposal",
    waitingFor: null,
  });
  assert.deepEqual(at({ submitted_as_proposal: { status: "SUBMITTED" } }), {
    stage: "proposalFeedback",
    waitingFor: "submitted_as_proposal",
  });
  const proposalDone = { submitted_as_proposal: { status: "FINISHED" } };
  assert.deepEqual(at(proposalDone), { stage: "build", waitingFor: null });
  assert.deepEqual(at({ ...proposalDone, peer_review: { status: "SUBMITTED" } }), {
    stage: "peerFeedback",
    waitingFor: "peer_review",
  });
  const peerDone = { ...proposalDone, peer_review: { status: "FINISHED" } };
  assert.equal(at(peerDone, { dataCollectionStatus: "SUBMITTED" }).stage, "collect");
  const collected = { dataCollectionStatus: "FINISHED" };
  assert.deepEqual(at(peerDone, collected), { stage: "report", waitingFor: null });
  assert.deepEqual(at({ ...peerDone, project_report: { status: "SUBMITTED" } }, collected), {
    stage: "report",
    waitingFor: "project_report",
  });
  assert.equal(at({ ...peerDone, project_report: { status: "FINISHED" } }, collected).stage, "done");
});

test("countStages counts every stage, unknown ones left out", () => {
  const counts = countStages(
    BOARD_STAGES,
    [{ s: "build", hot: true }, { s: "build" }, { s: "done" }, { s: "nowhere" }],
    (item) => item.s,
    (item) => !!item.hot
  );
  assert.equal(Object.keys(counts).length, BOARD_STAGES.length);
  assert.deepEqual(counts.build, { count: 2, attention: 1 });
  assert.deepEqual(counts.done, { count: 1, attention: 0 });
  assert.deepEqual(counts.proposal, { count: 0, attention: 0 });
});

// A Prisma stand-in: `viewer` is the caller's profile; every other model
// answers from `models`, or throws when a test wants that section to fail.
function fakeContext({ viewer, models = {}, session = { itemId: "me" } }) {
  const prisma = new Proxy(
    {},
    {
      get(_target, model) {
        if (model === "profile") {
          return { findUnique: async () => viewer, count: async () => 0 };
        }
        return new Proxy(
          {},
          {
            get(_t, method) {
              return async (args) => {
                const handler = models[model]?.[method];
                if (typeof handler === "function") return handler(args);
                if (handler !== undefined) return handler;
                return method === "count" ? 0 : [];
              };
            },
          }
        );
      },
    }
  );
  return { session, prisma };
}

const VIEWER = {
  id: "me",
  username: "ana",
  studiesInfo: null,
  permissions: [{ name: "SCIENTIST", canManageUsers: false }],
  studentIn: [],
  teacherIn: [],
  teachingTeamIn: [],
  mentorIn: [],
};

test("loadDashboardOverview needs a session", async () => {
  await assert.rejects(
    loadDashboardOverview(fakeContext({ viewer: VIEWER, session: null })),
    /signed in/
  );
});

test("roles come from classes and permissions", async () => {
  const viewer = {
    ...VIEWER,
    permissions: [{ name: "SPONSOR", canManageUsers: false }],
    mentorIn: [{ id: "c1", code: "C1", title: "Class" }],
  };
  const overview = await loadDashboardOverview(fakeContext({ viewer }));
  assert.deepEqual(overview.roles, {
    student: false,
    staff: true,
    scientist: false,
    sponsor: true,
    admin: false,
  });
  assert.deepEqual(overview.permissions, ["SPONSOR"]);
  assert.equal(overview.staffKind, "mentor");
  assert.deepEqual(overview.unavailable, []);
});

test("a failing section is named, the rest still answers", async () => {
  const errors = [];
  const originalError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    const overview = await loadDashboardOverview(
      fakeContext({
        viewer: VIEWER,
        models: {
          study: {
            findMany: () => {
              throw new Error("boom");
            },
          },
          taskShareInvite: { count: 2 },
        },
      })
    );
    assert.deepEqual(overview.unavailable, ["scientist"]);
    assert.deepEqual(overview.needs, [
      {
        kind: "taskShares",
        priority: 1,
        count: 2,
        target: { type: "tasksShared" },
        role: "everyone",
      },
    ]);
    assert.equal(errors.length, 1);
  } finally {
    console.error = originalError;
  }
});

test("scientist studies: stages, needs and hidden studies", async () => {
  const study = (id, status, extra = {}) => ({
    id,
    title: id,
    status,
    dataCollectionData: "REAL_DATA",
    updatedAt: new Date("2026-12-01"),
    authorId: "me",
    collaborators: [],
    ...extra,
  });
  const overview = await loadDashboardOverview(
    fakeContext({
      viewer: { ...VIEWER, studiesInfo: { archived: { hideInDevelop: true } } },
      models: {
        study: {
          findMany: [
            study("reviewed", "REVIEWED"),
            study("testing", "COLLECTING_DATA", { dataCollectionData: "TESTING" }),
            study("waiting", "IN_REVIEW"),
            study("archived", "WORKING"),
          ],
        },
        dataset: {
          findMany: [
            { studyId: "testing", profileId: "p1", guestId: null, completedAt: new Date("2026-12-07") },
            { studyId: "testing", profileId: "p1", guestId: null, completedAt: new Date("2026-12-06") },
            { studyId: "testing", profileId: null, guestId: "g1", completedAt: new Date("2026-12-05") },
            // The author's own run is not a participant.
            { studyId: "testing", profileId: "me", guestId: null, completedAt: new Date("2026-12-07") },
          ],
        },
      },
    }),
    { now: new Date("2026-12-08") }
  );
  const [pipeline] = overview.pipelines;
  assert.equal(pipeline.kind, "studies");
  assert.equal(pipeline.role, "scientist");
  assert.equal(pipeline.total, 3);
  assert.deepEqual(pipeline.counts.reviewed, { count: 1, attention: 1 });
  assert.deepEqual(pipeline.counts.collecting, { count: 1, attention: 1 });
  assert.deepEqual(pipeline.counts.inReview, { count: 1, attention: 0 });
  assert.deepEqual(
    overview.needs.map((n) => [n.kind, n.title]),
    [
      ["studyReviewed", "reviewed"],
      ["studyTestLabel", "testing"],
    ]
  );
  assert.deepEqual(overview.waiting.map((w) => w.title), ["waiting"]);
  assert.deepEqual(
    overview.activity.map((a) => [a.kind, a.count]),
    [["participants", 2]]
  );
});
