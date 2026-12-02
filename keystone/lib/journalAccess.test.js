const test = require("node:test");
const assert = require("node:assert/strict");
const {
  journalTeamWhere,
  journalListFilters,
  classAllowsStudentJournalSharing,
  journalCollaboratorScope,
} = require("./journalAccess");
const { matches } = require("./whereMatcher.testutil");

// Journal collections: j1 on study st1, j2 on board b1 (author S1,
// collaborator S4, class c1), j3 on a teacher's class template board,
// j4 with neither (legacy orphan).
const collections = [
  { id: "j1", study: { id: "st1" } },
  {
    id: "j2",
    project: {
      author: { id: "S1" },
      collaborators: [{ id: "S4" }],
      usedInClass: { id: "c1" },
    },
  },
  {
    id: "j3",
    project: {
      author: { id: "T" },
      collaborators: [],
      templateForClasses: [{ id: "c1" }],
    },
  },
  { id: "j4" },
];

function teamJournalIds(viewer) {
  const where = journalTeamWhere(viewer);
  return collections.filter((j) => matches(j, where)).map((j) => j.id);
}

// Journals (parts) and their nested workspaces/components.
const parts = [
  { id: "p1", vizJournal: { id: "j1" }, isTemplate: false, isPrivate: false },
  { id: "p2", vizJournal: { id: "j2" }, isTemplate: false, isPrivate: false },
  { id: "p4", vizJournal: { id: "j4" }, isTemplate: true, isPrivate: false },
  // S1's private journal on board j2
  {
    id: "p5",
    vizJournal: { id: "j2" },
    isTemplate: false,
    isPrivate: true,
    author: { id: "S1" },
    // added by class staff from a board linked to the study
    collaborators: [{ id: "K" }],
  },
];
const chapters = parts.map((p) => ({ id: `w-${p.id}`, vizPart: p }));
const sections = chapters.map((c) => ({ id: `c-${c.id}`, vizChapter: c }));

function visible(viewer, list, mode) {
  const filters = journalListFilters(teamJournalIds(viewer), {
    me: viewer.me,
    staffJournalIds: viewer.staffJournalIds || [],
  });
  const rows = { VizPart: parts, VizChapter: chapters, VizSection: sections }[
    list
  ];
  return rows.filter((r) => matches(r, filters[list][mode])).map((r) => r.id);
}

test("a study researcher owns the study's journal collection", () => {
  assert.deepEqual(teamJournalIds({ me: "R", studyIds: ["st1"] }), ["j1"]);
});

test("board author and collaborators own the board's journal collection", () => {
  assert.deepEqual(teamJournalIds({ me: "S1" }), ["j2"]);
  assert.deepEqual(teamJournalIds({ me: "S4" }), ["j2"]);
});

test("class staff own their students' board and class template journals", () => {
  assert.deepEqual(teamJournalIds({ me: "T2", staffClassIds: ["c1"] }), [
    "j2",
    "j3",
  ]);
});

test("a stranger owns nothing; orphan collections belong to no team", () => {
  assert.deepEqual(teamJournalIds({ me: "X" }), []);
});

test("strangers can read template journals, their workspaces and components", () => {
  assert.deepEqual(visible({ me: "X" }, "VizPart", "read"), ["p4"]);
  assert.deepEqual(visible({ me: "X" }, "VizChapter", "read"), ["w-p4"]);
  assert.deepEqual(visible({ me: "X" }, "VizSection", "read"), ["c-w-p4"]);
});

test("nobody outside the team can change a template", () => {
  assert.deepEqual(visible({ me: "X" }, "VizPart", "write"), []);
  assert.deepEqual(visible({ me: "X" }, "VizSection", "write"), []);
});

test("the team reads and changes everything in its journals", () => {
  const viewer = { me: "S4" };
  assert.deepEqual(visible(viewer, "VizPart", "read"), ["p2", "p4"]);
  assert.deepEqual(visible(viewer, "VizPart", "write"), ["p2"]);
  assert.deepEqual(visible(viewer, "VizChapter", "write"), ["w-p2"]);
  assert.deepEqual(visible(viewer, "VizSection", "write"), ["c-w-p2"]);
});

test("a private journal is hidden from teammates", () => {
  assert.deepEqual(visible({ me: "S4" }, "VizPart", "read"), ["p2", "p4"]);
  assert.deepEqual(visible({ me: "S4" }, "VizSection", "write"), ["c-w-p2"]);
});

test("the author reads and changes their private journal", () => {
  assert.deepEqual(visible({ me: "S1" }, "VizPart", "write"), ["p2", "p5"]);
  assert.deepEqual(visible({ me: "S1" }, "VizChapter", "read"), [
    "w-p2",
    "w-p4",
    "w-p5",
  ]);
});

test("class staff see private journals in their classes' collections", () => {
  const staff = { me: "T2", staffClassIds: ["c1"], staffJournalIds: ["j2"] };
  assert.deepEqual(visible(staff, "VizPart", "write"), ["p2", "p5"]);
});

test("students share journals only once the class turns it on", () => {
  assert.equal(classAllowsStudentJournalSharing(null), false);
  assert.equal(classAllowsStudentJournalSharing({}), false);
  assert.equal(
    classAllowsStudentJournalSharing({ allowStudentJournalSharing: false }),
    false
  );
  assert.equal(
    classAllowsStudentJournalSharing({ allowStudentJournalSharing: true }),
    true
  );
  assert.equal(
    classAllowsStudentJournalSharing('{"allowStudentJournalSharing":true}'),
    true
  );
  assert.equal(classAllowsStudentJournalSharing("not json"), false);
});

test("collaborators come from the study, the board and the study's boards", () => {
  const collection = {
    study: {
      author: { id: "A" },
      collaborators: [{ id: "B" }],
      proposal: [{ author: { id: "C" }, collaborators: [{ id: "D" }] }],
    },
    project: { author: { id: "E" }, collaborators: [{ id: "B" }, { id: "F" }] },
  };
  assert.deepEqual(journalCollaboratorScope(collection).sort(), [
    "A",
    "B",
    "C",
    "D",
    "E",
    "F",
  ]);
  assert.deepEqual(journalCollaboratorScope(collection, "A").sort(), [
    "B",
    "C",
    "D",
    "E",
    "F",
  ]);
  assert.deepEqual(journalCollaboratorScope({}), []);
});

test("a collaborator on a private journal reads and changes it", () => {
  // K is on no journal team: only p5 (and templates) for them.
  assert.deepEqual(visible({ me: "K" }, "VizPart", "read"), ["p4", "p5"]);
  assert.deepEqual(visible({ me: "K" }, "VizPart", "write"), ["p5"]);
  assert.deepEqual(visible({ me: "K" }, "VizSection", "write"), ["c-w-p5"]);
  // and still not for a teammate who was not added
  assert.deepEqual(visible({ me: "S4" }, "VizPart", "write"), ["p2"]);
});
