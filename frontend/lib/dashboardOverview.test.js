// Run with: node --test lib/dashboardOverview.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  ENGLISH,
  englishText,
  reviewTab,
  overviewHref,
  needTone,
  startAreas,
  isOverviewEnabled,
  availableRoles,
  roleLabelKey,
  overviewForRole,
  pipelineSteps,
} = require("./dashboardOverview");

test("en-us/home.json carries the overview text unchanged", () => {
  const file = path.join(__dirname, "../locales/en-us/home.json");
  const home = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(home.overview, ENGLISH);
});

test("englishText picks the plural form and the exact zero", () => {
  assert.equal(englishText("needs.taskShares.title", { count: 1 }), "1 task was shared with you");
  assert.equal(
    englishText("needs.taskShares.title", { count: 3 }),
    "{{count}} tasks were shared with you"
  );
  assert.equal(
    englishText("needs.opportunityReturned.meta", { count: 0 }),
    "Returned with review notes"
  );
  assert.equal(englishText("needs.consentToReview.title"), "Review the consent protocol “{{title}}”");
  assert.equal(englishText("needs.nothing.title"), undefined);
});

test("every kind the server sends has words", () => {
  const needs = [
    "peerFeedbackToGive", "feedbackReceived", "assignmentsOpen", "connectRank",
    "boardsSubmitted", "inactiveProjects", "consentToReview", "taskShares",
    "studyReviewed", "studyTestLabel", "opportunityReturned", "opportunityDraft",
    "opportunitiesToReview", "ticketsHigh", "ticketsNew",
  ];
  for (const kind of needs) {
    for (const part of ["title", "meta", "reason", "cta"]) {
      const text =
        englishText(`needs.${kind}.${part}`, { count: 2 }) ??
        englishText(`needs.${kind}.metaClass`);
      assert.ok(text, `needs.${kind}.${part}`);
    }
  }
  for (const kind of ["boardSubmitted", "studyInReview", "opportunityInReview"]) {
    assert.ok(englishText(`waiting.${kind}`), kind);
  }
  for (const kind of ["submitted", "feedback", "participants", "newAccounts", "platformSubmissions"]) {
    assert.ok(englishText(`activity.${kind}`, { count: 2 }), kind);
  }
  const stages = [
    "working", "inReview", "reviewed", "collecting", "completed",
    "draft", "accepted", "published", "closed",
  ];
  for (const stage of stages) assert.ok(englishText(`stage.${stage}`), stage);
  for (const step of ["submitted_as_proposal", "peer_review", "data_collection", "project_report", "done"]) {
    assert.ok(englishText(`step.${step}`), step);
  }
  for (const part of ["title", "meta", "reason"]) {
    assert.ok(englishText(`needs.chooseClass.${part}`), `chooseClass.${part}`);
  }
  for (const part of ["titleNoMain", "metaNoMain", "titleSeveralMain", "metaSeveralMain", "reason"]) {
    assert.ok(englishText(`needs.chooseProject.${part}`), `chooseProject.${part}`);
  }
  for (const kind of ["myProject", "classProjects", "studies", "opportunities", "platform"]) {
    assert.ok(englishText(`pipeline.${kind}.title`), kind);
  }
  const areas = [
    "studentClasses", "myProjects", "assignments", "staffClasses", "classProjects",
    "toReview", "studies", "participants", "opportunities", "matches", "tickets",
    "opportunitiesToReview", "newAccounts", "activeProjects",
  ];
  for (const kind of areas) {
    assert.ok(englishText(`area.${kind}.label`), kind);
    assert.ok(englishText(`area.${kind}.detail`, { count: 2 }), kind);
  }
});

test("reviewTab follows the Feedback Center selectors", () => {
  assert.equal(reviewTab("submitted_as_proposal"), "proposals");
  assert.equal(reviewTab("peer_review"), "inreview");
  assert.equal(reviewTab("project_report"), "report");
  assert.equal(reviewTab("custom_step"), "custom_step");
});

test("overviewHref builds the app's links", () => {
  assert.equal(overviewHref({ type: "board", id: "b 1" }), "/builder/projects?selector=b%201");
  assert.equal(
    overviewHref({ type: "study", id: "s1", tab: "collect" }),
    "/builder/studies?selector=s1&tab=collect"
  );
  assert.equal(
    overviewHref({ type: "reviewList", milestone: "peer_review", classId: "c1" }),
    "/dashboard/review/inreview?class=c1"
  );
  assert.equal(
    overviewHref({ type: "studentClass", code: "ABC", page: "assignments" }),
    "/dashboard/classes/ABC?page=assignments"
  );
  assert.equal(overviewHref({ type: "studentClass" }), "/dashboard/classes");
  assert.equal(
    overviewHref({ type: "studentRound", code: "ABC", roundId: "r1" }),
    "/dashboard/classes/ABC?page=opportunities&round=r1"
  );
  assert.equal(
    overviewHref({ type: "staffClass", code: "T1", page: "dashboard", steps: "peer_review" }),
    "/dashboard/myclasses/T1?page=dashboard&steps=peer_review"
  );
  assert.equal(overviewHref({ type: "consent", code: "irb1" }), "/dashboard/irb/irb1");
  assert.equal(overviewHref({ type: "tasksShared" }), "/dashboard/develop/tasks?filter=shared");
  assert.equal(
    overviewHref({ type: "sponsorOpportunity", id: "o1" }),
    "/dashboard/sponsor-connect/opportunities?op=o1&tab=proposal"
  );
  assert.equal(overviewHref({ type: "reviewQueue" }), "/dashboard/connect/review-queue");
  assert.equal(overviewHref({ type: "management", page: "users" }), "/dashboard/management/users");
  assert.equal(overviewHref({ type: "nowhere" }), null);
  assert.equal(overviewHref(null), null);
});

test("needTone follows the priority", () => {
  assert.equal(needTone({ priority: 0 }), "urgent");
  assert.equal(needTone({ priority: 1 }), "soon");
  assert.equal(needTone({ priority: 2 }), "anytime");
  assert.equal(needTone({}), "anytime");
});

test("startAreas points people with a role but nothing yet to a start", () => {
  const overview = {
    permissions: ["TEACHER", "SCIENTIST", "STUDENT"],
    roles: { staff: false, student: true },
    pipelines: [],
  };
  assert.deepEqual(
    startAreas(overview).map((card) => card.kind),
    ["startClass", "startStudy"]
  );
  assert.deepEqual(
    startAreas({ ...overview, roles: { staff: true, student: true }, pipelines: [{ kind: "studies" }] }),
    []
  );
});

test("isOverviewEnabled: off unless asked for, the query beats the setting", () => {
  assert.equal(isOverviewEnabled({}, undefined), false);
  assert.equal(isOverviewEnabled({ overview: "new" }, undefined), true);
  assert.equal(isOverviewEnabled({ overview: ["new"] }, undefined), true);
  assert.equal(isOverviewEnabled({ overview: "yes" }, undefined), false);
  assert.equal(isOverviewEnabled({}, "on"), true);
  assert.equal(isOverviewEnabled({ overview: "old" }, "on"), false);
  assert.equal(isOverviewEnabled(undefined, "on"), true);
});

const MIXED = {
  roles: { student: false, staff: true, scientist: true, sponsor: false, admin: false },
  staffKind: "teacher",
  permissions: ["TEACHER", "SCIENTIST", "STUDENT"],
  pipelines: [
    { kind: "classProjects", role: "staff" },
    { kind: "studies", role: "scientist" },
  ],
  needs: [
    { kind: "boardsSubmitted", role: "staff" },
    { kind: "taskShares", role: "everyone" },
    { kind: "studyReviewed", role: "scientist" },
  ],
  waiting: [{ kind: "studyInReview", role: "scientist" }],
  activity: Array.from({ length: 12 }, (_, i) => ({ kind: "submitted", role: "staff", at: String(i) })),
  areas: [{ kind: "staffClasses", role: "staff" }],
};

test("availableRoles lists the roles with something to show, in order", () => {
  // The student start card makes the student view available.
  assert.deepEqual(availableRoles(MIXED), ["student", "staff", "scientist"]);
  assert.deepEqual(availableRoles({ roles: { sponsor: true } }), ["sponsor"]);
  assert.deepEqual(availableRoles(null), []);
});

test("roleLabelKey names the staff role by what the person does", () => {
  assert.equal(roleLabelKey("staff", MIXED), "teacher");
  assert.equal(roleLabelKey("staff", { staffKind: "mentor" }), "mentor");
  assert.equal(roleLabelKey("admin", MIXED), "admin");
});

test("overviewForRole keeps the role's items and everyone's", () => {
  const scientist = overviewForRole(MIXED, "scientist");
  assert.deepEqual(scientist.pipelines.map((p) => p.kind), ["studies"]);
  assert.deepEqual(scientist.needs.map((n) => n.kind), ["taskShares", "studyReviewed"]);
  assert.deepEqual(scientist.waiting.map((w) => w.kind), ["studyInReview"]);
  assert.deepEqual(scientist.activity, []);
  assert.deepEqual(scientist.areas, []);

  const student = overviewForRole(MIXED, "student");
  assert.deepEqual(student.areas.map((a) => a.kind), ["startLearning"]);

  const all = overviewForRole(MIXED);
  assert.equal(all.needs.length, 3);
  assert.equal(all.activity.length, 8);
  assert.deepEqual(all.areas.map((a) => a.kind), ["staffClasses", "startLearning"]);
});

test("pipelineSteps: a project's milestones then done, or fixed stages", () => {
  assert.deepEqual(
    pipelineSteps({
      kind: "myProject",
      steps: [
        { key: "submitted_as_proposal", title: null },
        { key: "pilot_test", title: "Pilot test" },
      ],
    }),
    [
      { key: "submitted_as_proposal", title: null, milestone: true },
      { key: "pilot_test", title: "Pilot test", milestone: true },
      { key: "done", title: null, milestone: true },
    ]
  );
  assert.deepEqual(pipelineSteps({ kind: "studies", stages: ["working", "completed"] }), [
    { key: "working", title: null, milestone: false },
    { key: "completed", title: null, milestone: false },
  ]);
});
