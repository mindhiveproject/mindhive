const test = require("node:test");
const assert = require("node:assert/strict");
const {
  countStages,
  currentStudentClass,
  loadDashboardOverview,
} = require("./dashboardOverview");

test("countStages counts every stage, unknown ones left out", () => {
  const keys = ["proposal", "build", "done"];
  const counts = countStages(
    keys,
    [{ s: "build", hot: true }, { s: "build" }, { s: "done" }, { s: "nowhere" }],
    (item) => item.s,
    (item) => !!item.hot
  );
  assert.deepEqual(Object.keys(counts), keys);
  assert.deepEqual(counts.build, { count: 2, attention: 1 });
  assert.deepEqual(counts.done, { count: 1, attention: 0 });
  assert.deepEqual(counts.proposal, { count: 0, attention: 0 });
});

test("currentStudentClass: the only class, else the chosen one", () => {
  const one = { studentIn: [{ id: "c1" }] };
  assert.equal(currentStudentClass(one).id, "c1");
  const two = { studentIn: [{ id: "c1" }, { id: "c2" }], dashboardSettings: null };
  assert.equal(currentStudentClass(two), null);
  assert.equal(
    currentStudentClass({ ...two, dashboardSettings: '{"studentClassId":"c2"}' }, true).id,
    "c2"
  );
  // A class they left is not chosen any more.
  assert.equal(currentStudentClass({ ...two, dashboardSettings: { studentClassId: "c9" } }), null);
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

// ------------------------------------------------- boards and milestones

const NOW = new Date("2026-12-08");
const projectBoard = (id, extra = {}) => ({
  id,
  title: id,
  isMain: false,
  authorId: "me",
  usedInClassId: "c2",
  clonedFromId: "tA",
  _count: { templateMilestones: 0 },
  createdAt: new Date("2026-11-01"),
  updatedAt: new Date("2026-12-01"),
  milestoneStatus: null,
  collaborators: [],
  study: null,
  ...extra,
});

// Template A: proposal, then its own "pilot test". Template B: proposal, peer
// feedback, project report.
const TEMPLATE_MODELS = {
  proposalSection: {
    findMany: [
      { id: "sA", boardId: "tA", position: 0 },
      { id: "sB", boardId: "tB", position: 0 },
    ],
  },
  proposalCard: {
    findMany: [
      { id: "a1", sectionId: "sA", position: 0, type: "ACTION_SUBMIT", milestoneId: null },
      { id: "a2", sectionId: "sA", position: 1, type: "ACTION", milestoneId: "m-pilot" },
      { id: "b1", sectionId: "sB", position: 0, type: "ACTION_SUBMIT", milestoneId: null },
      { id: "b2", sectionId: "sB", position: 1, type: "ACTION_PEER_FEEDBACK", milestoneId: null },
      { id: "b3", sectionId: "sB", position: 2, type: "ACTION_PROJECT_REPORT", milestoneId: null },
    ],
  },
  milestone: {
    findMany: ({ where }) =>
      where.scope === "template"
        ? [
            {
              id: "m-pilot",
              key: "pilot_test",
              title: "Pilot test",
              scope: "template",
              templateBoardId: "tA",
              statusTarget: "board",
              logEventName: "MILESTONE_SUBMITTED_PILOT_TEST",
              isActive: true,
              canReview: [],
            },
          ]
        : [],
  },
};

// The student's own boards, classmates' boards, or the template boards
// milestonesForBoards looks up, depending on the query.
function boardModels({ own = [], classmates = [], all = [] }) {
  return {
    ...TEMPLATE_MODELS,
    proposalBoard: {
      findMany: ({ where }) => {
        if (where.id) {
          return [
            { id: "tA", title: "Template A" },
            { id: "tB", title: "Template B" },
          ];
        }
        const text = JSON.stringify(where);
        if (text.includes('"NOT":{"OR"')) return classmates;
        if (text.includes('"authorId":"me"')) return own;
        return all;
      },
    },
  };
}

const STUDENT = {
  ...VIEWER,
  permissions: [],
  studentIn: [
    { id: "c1", code: "C1", title: "Biology" },
    { id: "c2", code: "C2", title: "Psychology" },
  ],
  dashboardSettings: null,
};

test("a student in several classes is asked which class first", async () => {
  const overview = await loadDashboardOverview(
    fakeContext({ viewer: STUDENT, models: boardModels({ own: [projectBoard("p1")] }) }),
    { now: NOW }
  );
  assert.equal(overview.needs[0].kind, "chooseClass");
  assert.deepEqual(overview.needs[0].options.map((o) => o.id), ["c1", "c2"]);
  assert.deepEqual(overview.pipelines, []);
  assert.deepEqual(overview.student, { classId: null, classes: STUDENT.studentIn });
});

test("with no main project in the class, the student is asked which one", async () => {
  const viewer = { ...STUDENT, dashboardSettings: { studentClassId: "c2" } };
  const overview = await loadDashboardOverview(
    fakeContext({
      viewer,
      models: boardModels({ own: [projectBoard("p1"), projectBoard("p2")] }),
    }),
    { now: NOW }
  );
  const [choose] = overview.needs;
  assert.equal(choose.kind, "chooseProject");
  assert.equal(choose.choice, "noMain");
  assert.equal(choose.title, "Psychology");
  assert.deepEqual(choose.options.map((o) => o.id), ["p1", "p2"]);
  assert.deepEqual(overview.pipelines, []);
  assert.equal(overview.student.classId, "c2");
});

test("several main projects in one class: the student keeps one", async () => {
  const viewer = { ...STUDENT, dashboardSettings: { studentClassId: "c2" } };
  const overview = await loadDashboardOverview(
    fakeContext({
      viewer,
      models: boardModels({
        own: [
          projectBoard("p1", { isMain: true }),
          projectBoard("p2", { isMain: true }),
          projectBoard("p3"),
        ],
      }),
    }),
    { now: NOW }
  );
  const [choose] = overview.needs;
  assert.equal(choose.choice, "severalMain");
  assert.deepEqual(choose.options.map((o) => o.id), ["p1", "p2"]);
});

test("the main project's strip has its template's own milestones", async () => {
  const viewer = { ...STUDENT, studentIn: [STUDENT.studentIn[1]] };
  const main = projectBoard("p1", {
    isMain: true,
    milestoneStatus: {
      submitted_as_proposal: { status: "FINISHED" },
      pilot_test: { status: "SUBMITTED", submittedAt: "2026-12-05T10:00:00.000Z" },
    },
  });
  const overview = await loadDashboardOverview(
    fakeContext({
      viewer,
      models: boardModels({ own: [main, projectBoard("p2")] }),
    }),
    { now: NOW }
  );
  const [pipeline] = overview.pipelines;
  assert.equal(pipeline.kind, "myProject");
  assert.deepEqual(pipeline.steps, [
    { key: "submitted_as_proposal", title: null },
    { key: "pilot_test", title: "Pilot test" },
  ]);
  assert.equal(pipeline.current, "pilot_test");
  assert.equal(pipeline.waitingFor, "pilot_test");
  assert.equal(pipeline.waitingTitle, "Pilot test");
  assert.deepEqual(
    overview.waiting.map((w) => [w.kind, w.milestone, w.milestoneTitle, w.since]),
    [["boardSubmitted", "pilot_test", "Pilot test", "2026-12-05T10:00:00.000Z"]]
  );
  assert.ok(!overview.needs.some((n) => n.kind === "chooseProject"));
});

test("a teacher gets one strip per project template", async () => {
  const viewer = {
    ...VIEWER,
    permissions: [{ name: "TEACHER", canManageUsers: false }],
    teacherIn: [{ id: "c2", code: "C2", title: "Psychology" }],
  };
  const boards = [
    projectBoard("a1", { authorId: "s1" }),
    projectBoard("a2", {
      authorId: "s2",
      milestoneStatus: { submitted_as_proposal: { status: "SUBMITTED", submittedAt: "2026-12-01" } },
    }),
    projectBoard("b1", { authorId: "s3", clonedFromId: "tB" }),
    // Made from template B too. B is not one of this class's project
    // boards (moved in from another class): both count as other projects.
    projectBoard("x1", { authorId: "s4", clonedFromId: "tB" }),
  ];
  const overview = await loadDashboardOverview(
    fakeContext({
      viewer,
      models: {
        ...boardModels({ all: boards }),
        class: {
          findMany: [{ templateProposalId: "tA", classTemplateBoards: [] }],
        },
      },
    }),
    { now: NOW }
  );
  const strips = overview.pipelines.filter((p) => p.kind === "classProjects");
  assert.deepEqual(
    strips.map((p) => [p.template, p.total, p.steps.map((s) => s.key)]),
    [
      ["Template A", 2, ["submitted_as_proposal", "pilot_test"]],
      [null, 2, ["submitted_as_proposal", "peer_review", "project_report"]],
    ]
  );
  assert.deepEqual(strips[0].counts.submitted_as_proposal, { count: 2, attention: 1 });
  assert.equal(strips[0].className, "Psychology");
  const submitted = overview.needs.find((n) => n.kind === "boardsSubmitted");
  assert.equal(submitted.milestone, "submitted_as_proposal");
  assert.equal(submitted.count, 1);
  assert.equal(submitted.priority, 0);
});

test("a project without milestone cards is still shown, with its class", async () => {
  const viewer = { ...STUDENT, studentIn: [STUDENT.studentIn[1]] };
  // Made from no project board, and without action cards of its own.
  const main = projectBoard("p1", { isMain: true, clonedFromId: null });
  const overview = await loadDashboardOverview(
    fakeContext({
      viewer,
      models: {
        ...boardModels({ own: [main, projectBoard("p2")] }),
        proposalSection: { findMany: [] },
        proposalCard: { findMany: [] },
      },
    }),
    { now: NOW }
  );
  assert.deepEqual(
    overview.pipelines.map((p) => [p.kind, p.title, p.className, p.steps, p.current]),
    [["myProject", "p1", "Psychology", [], null]]
  );
  assert.deepEqual(overview.pipelines[0].target, { type: "board", id: "p1" });
  assert.deepEqual(overview.waiting, []);
});

test("a student with no project in the class is told so", async () => {
  const viewer = { ...STUDENT, studentIn: [STUDENT.studentIn[1]] };
  const overview = await loadDashboardOverview(
    fakeContext({ viewer, models: boardModels({ own: [] }) }),
    { now: NOW }
  );
  const [pipeline] = overview.pipelines;
  assert.equal(pipeline.kind, "myProject");
  assert.equal(pipeline.title, null);
  assert.equal(pipeline.className, "Psychology");
  assert.deepEqual(pipeline.target, { type: "develop", page: "projects" });
  assert.equal(overview.student.classId, "c2");
});
