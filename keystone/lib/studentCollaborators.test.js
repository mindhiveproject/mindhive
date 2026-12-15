const test = require("node:test");
const assert = require("node:assert/strict");
const {
  collaboratorChange,
  mayChangeCollaborators,
  studentsManageCollaborators,
} = require("./studentCollaborators");

const p = (id) => ({ id });
const klass = (settings) => ({
  id: "c1",
  settings,
  creator: p("teacher"),
  teachingTeam: [p("coteacher")],
  mentors: [p("mentor")],
});
const locked = klass({});
const open = klass({ studentsManageCollaborators: true });

test("collaboratorChange: connect and disconnect", () => {
  assert.deepEqual(
    collaboratorChange(["a"], { connect: [p("a"), p("b")], disconnect: [p("a")] }),
    { added: ["b"], removed: ["a"] }
  );
});

test("collaboratorChange: set compares with the current list", () => {
  assert.deepEqual(collaboratorChange(["a", "b"], { set: [p("a"), p("b")] }), {
    added: [],
    removed: [],
  });
  assert.deepEqual(collaboratorChange(["a", "b"], { set: [p("b"), p("c")] }), {
    added: ["c"],
    removed: ["a"],
  });
});

test("a student in a locked class may not add a classmate", () => {
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "s1", classes: [locked], onObject: true, added: ["s2"] }),
    false
  );
});

test("a student may remove another only when the class allows it", () => {
  const change = { kind: "board", me: "s1", onObject: true, removed: ["s2"] };
  assert.equal(mayChangeCollaborators({ ...change, classes: [locked] }), false);
  assert.equal(mayChangeCollaborators({ ...change, classes: [open] }), true);
});

test("adding or removing yourself is always allowed", () => {
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "s1", classes: [locked], added: ["s1"] }),
    true
  );
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "s1", classes: [locked], removed: ["s1"] }),
    true
  );
});

test("a student on the object in an open class may add people", () => {
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "s1", classes: [open], onObject: true, added: ["s2"] }),
    true
  );
});

test("someone not on the object may not add others, even in an open class", () => {
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "s9", classes: [open], onObject: false, added: ["s2"] }),
    false
  );
});

test("class staff and admins always may", () => {
  for (const me of ["teacher", "coteacher", "mentor"]) {
    assert.equal(
      mayChangeCollaborators({ kind: "board", me, classes: [locked], added: ["s2"] }),
      true
    );
  }
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "x", isAdmin: true, classes: [locked], added: ["s2"] }),
    true
  );
});

test("no class: people on the object may", () => {
  assert.equal(
    mayChangeCollaborators({ kind: "board", me: "s1", onObject: true, added: ["s2"] }),
    true
  );
});

test("pre-approved people (a board's team) may be added in a locked class", () => {
  assert.equal(
    mayChangeCollaborators({
      kind: "board",
      me: "s1",
      classes: [locked],
      onObject: true,
      added: ["s2"],
      preApproved: ["s2"],
    }),
    true
  );
});

test("any one open class is enough (as the frontend's some())", () => {
  assert.equal(
    mayChangeCollaborators({
      kind: "board",
      me: "s1",
      classes: [locked, { ...open, id: "c2" }],
      onObject: true,
      added: ["s2"],
    }),
    true
  );
});

test("settings stored as a JSON string (SQLite) are read", () => {
  assert.equal(
    mayChangeCollaborators({
      kind: "board",
      me: "s1",
      classes: [klass(JSON.stringify({ studentsManageCollaborators: true }))],
      onObject: true,
      added: ["s2"],
    }),
    true
  );
});

test("board and study have their own keys", () => {
  const k = klass({
    studentsManageBoardCollaborators: true,
    studentsManageStudyCollaborators: false,
  });
  assert.equal(studentsManageCollaborators(k, "board"), true);
  assert.equal(studentsManageCollaborators(k, "study"), false);
});

test("a kind's own key wins over the older shared key", () => {
  const k = klass({
    studentsManageCollaborators: true,
    studentsManageStudyCollaborators: false,
  });
  assert.equal(studentsManageCollaborators(k, "board"), true);
  assert.equal(studentsManageCollaborators(k, "study"), false);
});

test("without its own key a kind falls back to the shared key", () => {
  assert.equal(studentsManageCollaborators(open, "study"), true);
  assert.equal(studentsManageCollaborators(locked, "board"), false);
});

test("consent protocols have their own setting, with no legacy fallback", () => {
  assert.equal(studentsManageCollaborators(open, "consent"), false);
  const consentOpen = klass({ studentsManageConsentCollaborators: true });
  assert.equal(studentsManageCollaborators(consentOpen, "consent"), true);
  assert.equal(
    mayChangeCollaborators({
      kind: "consent",
      me: "s1",
      classes: [consentOpen],
      onObject: true,
      added: ["s2"],
    }),
    true
  );
  assert.equal(
    mayChangeCollaborators({
      kind: "consent",
      me: "s1",
      classes: [open],
      onObject: true,
      added: ["s2"],
    }),
    false
  );
});
