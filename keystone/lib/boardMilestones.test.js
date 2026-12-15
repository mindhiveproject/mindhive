const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_GLOBAL_MILESTONES,
  boardProgress,
  listMilestones,
  mergePool,
  milestoneState,
  milestonesForBoards,
  sourceBoardId,
} = require("./boardMilestones");

const GLOBALS = DEFAULT_GLOBAL_MILESTONES;
const custom = (id, key, extra = {}) => ({
  id,
  key,
  title: key.replace(/_/g, " "),
  scope: "template",
  actionCardType: null,
  statusTarget: "board",
  legacyBoardStatusField: "",
  legacyOpenForCommentsField: "",
  logEventName: `MILESTONE_SUBMITTED_${key.toUpperCase()}`,
  position: 0,
  isActive: true,
  canReview: [],
  ...extra,
});
const card = (sectionPosition, position, fields) => ({ sectionPosition, position, ...fields });
const keys = (list) => list.map((m) => m.key);

test("listMilestones follows the board's action cards, in section and card order", () => {
  const pilot = custom("m-pilot", "pilot_test");
  const pool = mergePool(GLOBALS, [pilot]);
  const listed = listMilestones(
    [
      card(1, 2, { type: "ACTION_PROJECT_REPORT" }),
      card(0, 5, { type: "ACTION_SUBMIT" }),
      card(1, 1, { type: "ACTION", milestoneId: "m-pilot" }),
    ],
    pool,
    new Map()
  );
  // No peer feedback or data collection card: those steps are not listed.
  assert.deepEqual(keys(listed), ["submitted_as_proposal", "pilot_test", "project_report"]);
  // Platform milestones are named by the page; a template's keep their title.
  assert.equal(listed[0].title, null);
  assert.equal(listed[1].title, "pilot test");
});

test("a section without a position comes last, as on the board", () => {
  const listed = listMilestones(
    [
      card(null, 0, { type: "ACTION_PROJECT_REPORT" }),
      card(8192, 1, { type: "ACTION_SUBMIT" }),
      card(32768, 0, { type: "ACTION_PEER_FEEDBACK" }),
    ],
    GLOBALS,
    new Map()
  );
  assert.deepEqual(keys(listed), ["submitted_as_proposal", "peer_review", "project_report"]);
});

test("listMilestones leaves out inactive and repeated milestones", () => {
  const off = custom("m-off", "retired", { isActive: false });
  const pool = mergePool(GLOBALS, [off]);
  const listed = listMilestones(
    [
      card(0, 0, { type: "ACTION_SUBMIT" }),
      card(0, 1, { type: "ACTION_SUBMIT" }),
      card(0, 2, { milestoneId: "m-off" }),
      card(0, 3, { milestoneId: "default:submitted_as_proposal" }),
    ],
    pool,
    new Map()
  );
  assert.deepEqual(keys(listed), ["submitted_as_proposal"]);
});

test("a template milestone replaces the platform one with its key", () => {
  const renamed = custom("m-proposal", "submitted_as_proposal", {
    title: "Research question",
    actionCardType: "ACTION_SUBMIT",
  });
  const [first] = listMilestones(
    [card(0, 0, { type: "ACTION_SUBMIT" })],
    mergePool(GLOBALS, [renamed]),
    new Map()
  );
  assert.equal(first.id, "m-proposal");
  assert.equal(first.title, "Research question");
});

test("a card's milestone from another template is still found", () => {
  const elsewhere = custom("m-other", "interviews");
  const [found] = listMilestones(
    [card(0, 0, { milestoneId: "m-other" })],
    mergePool(GLOBALS, []),
    new Map([["m-other", elsewhere]])
  );
  assert.equal(found.key, "interviews");
});

test("sourceBoardId: own template milestones, else the board it was made from", () => {
  assert.equal(sourceBoardId({ id: "b", clonedFromId: "t", _count: { templateMilestones: 2 } }), "b");
  assert.equal(sourceBoardId({ id: "b", clonedFromId: "t", _count: { templateMilestones: 0 } }), "t");
  assert.equal(sourceBoardId({ id: "b", clonedFromId: null }), "b");
});

const [PROPOSAL, PEER, DATA, REPORT] = GLOBALS.map((m) =>
  listMilestones([card(0, 0, { type: m.actionCardType })], GLOBALS, new Map())[0]
);
const PILOT = listMilestones(
  [card(0, 0, { milestoneId: "m-pilot" })],
  [custom("m-pilot", "pilot_test")],
  new Map()
)[0];

test("milestoneState: status entry, any key case, legacy columns, text JSON", () => {
  const stored = { milestoneStatus: { PEER_REVIEW: { status: "SUBMITTED", openForComments: true, submittedAt: "2026-12-01" } } };
  assert.deepEqual(milestoneState(stored, PEER), {
    status: "SUBMITTED",
    open: true,
    submittedAt: "2026-12-01",
  });
  const legacy = { milestoneStatus: null, projectReportStatus: "IN_PROGRESS", projectReportOpenForComments: true };
  assert.deepEqual(milestoneState(legacy, REPORT), { status: "IN_PROGRESS", open: true, submittedAt: null });
  assert.equal(milestoneState({ milestoneStatus: null }, PILOT).status, "NOT_STARTED");
  const text = { milestoneStatus: '{"pilot_test":{"status":"FINISHED"}}' };
  assert.equal(milestoneState(text, PILOT, true).status, "FINISHED");
});

test("milestoneState takes data collection from the study", () => {
  const board = {
    milestoneStatus: { data_collection: { status: "FINISHED" } },
    study: { dataCollectionStatus: "SUBMITTED", dataCollectionOpenForParticipation: true },
  };
  assert.deepEqual(milestoneState(board, DATA), { status: "SUBMITTED", open: true, submittedAt: null });
  assert.equal(milestoneState({ study: { dataCollectionStatus: "IN_PROGRESS" } }, DATA).status, "NOT_STARTED");
});

test("boardProgress walks the board's own milestones", () => {
  const steps = [PROPOSAL, PILOT, DATA, REPORT];
  const at = (milestoneStatus, study = null) => boardProgress({ milestoneStatus, study }, steps);
  assert.deepEqual(at({}), { current: "submitted_as_proposal", waitingFor: null, submittedAt: null });
  const proposalSubmitted = at({
    submitted_as_proposal: { status: "SUBMITTED", submittedAt: "2026-12-02" },
  });
  assert.equal(proposalSubmitted.current, "submitted_as_proposal");
  assert.equal(proposalSubmitted.waitingFor.key, "submitted_as_proposal");
  assert.equal(proposalSubmitted.submittedAt, "2026-12-02");

  const proposalDone = { submitted_as_proposal: { status: "FINISHED" } };
  // The template's own step comes next; there is no peer feedback step.
  assert.equal(at(proposalDone).current, "pilot_test");
  const pilotDone = { ...proposalDone, pilot_test: { status: "FINISHED" } };
  // A submitted study is collecting data, not waiting for feedback.
  const collecting = at(pilotDone, { dataCollectionStatus: "SUBMITTED" });
  assert.deepEqual(collecting, { current: "data_collection", waitingFor: null, submittedAt: null });
  const collected = { dataCollectionStatus: "FINISHED" };
  assert.equal(at(pilotDone, collected).current, "project_report");
  assert.equal(
    at({ ...pilotDone, project_report: { status: "FINISHED" } }, collected).current,
    "done"
  );
});

// Prisma stand-in for milestonesForBoards: answers from fixed rows.
function fakePrisma({ boards = [], sections = [], cards = [], milestones = [] }) {
  const pick = (rows, where) =>
    rows.filter((row) =>
      Object.entries(where || {}).every(([field, cond]) => {
        if (cond && typeof cond === "object" && "in" in cond) return cond.in.includes(row[field]);
        if (field === "OR") return true;
        return row[field] === cond;
      })
    );
  return {
    proposalBoard: { findMany: async ({ where }) => pick(boards, where) },
    proposalSection: { findMany: async ({ where }) => pick(sections, where) },
    proposalCard: { findMany: async ({ where }) => pick(cards, { sectionId: where.sectionId }) },
    milestone: { findMany: async ({ where }) => pick(milestones, where) },
  };
}

test("milestonesForBoards reads each board's template, with platform defaults on an unseeded database", async () => {
  const prisma = fakePrisma({
    boards: [
      { id: "tA", title: "Template A" },
      { id: "tB", title: "Template B" },
    ],
    sections: [
      { id: "sA", boardId: "tA", position: 0 },
      { id: "sB", boardId: "tB", position: 0 },
    ],
    cards: [
      { id: "1", sectionId: "sA", position: 0, type: "ACTION_SUBMIT", milestoneId: null },
      { id: "2", sectionId: "sA", position: 1, type: "ACTION_PEER_FEEDBACK", milestoneId: null },
      { id: "3", sectionId: "sB", position: 0, type: "ACTION", milestoneId: "m-pilot" },
      { id: "4", sectionId: "sB", position: 1, type: "ACTION_PROJECT_REPORT", milestoneId: null },
    ],
    milestones: [{ ...custom("m-pilot", "pilot_test"), templateBoardId: "tB" }],
  });
  const loaded = await milestonesForBoards(prisma, [
    { id: "b1", clonedFromId: "tA", _count: { templateMilestones: 0 } },
    { id: "b2", clonedFromId: "tB", _count: { templateMilestones: 0 } },
  ]);
  const of = (id) => keys(loaded.sources.get(loaded.sourceOf.get(id)).milestones);
  assert.deepEqual(of("b1"), ["submitted_as_proposal", "peer_review"]);
  assert.deepEqual(of("b2"), ["pilot_test", "project_report"]);
  assert.equal(loaded.sources.get("tB").title, "Template B");
  assert.deepEqual(loaded.events.get("MILESTONE_SUBMITTED_PILOT_TEST"), {
    key: "pilot_test",
    title: "pilot test",
  });
  assert.equal(loaded.events.get("PROPOSAL_SUBMITTED_FOR_REVIEW").key, "submitted_as_proposal");
});
