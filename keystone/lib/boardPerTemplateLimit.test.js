const test = require("node:test");
const assert = require("node:assert/strict");
const {
  BOARD_LIMIT_ERROR,
  boardLimitError,
} = require("./boardPerTemplateLimit");

const p = (id) => ({ id });
const klass = (settings = {}) => ({
  id: "c1",
  settings,
  creator: p("teacher"),
  teachingTeam: [p("coteacher")],
  mentors: [p("mentor")],
});

test("a student's first board from a template is allowed", () => {
  assert.equal(
    boardLimitError({ me: "s1", klass: klass(), existingCount: 0 }),
    null
  );
});

test("a second board is blocked by default", () => {
  assert.equal(
    boardLimitError({ me: "s1", klass: klass(), existingCount: 1 }),
    BOARD_LIMIT_ERROR
  );
});

test("a class that allows more boards does not block", () => {
  const allowing = klass({ allowStudentMultipleBoardsPerTemplate: true });
  assert.equal(
    boardLimitError({ me: "s1", klass: allowing, existingCount: 3 }),
    null
  );
});

test("settings stored as a JSON string are read", () => {
  const allowing = klass(
    JSON.stringify({ allowStudentMultipleBoardsPerTemplate: true })
  );
  assert.equal(
    boardLimitError({ me: "s1", klass: allowing, existingCount: 1 }),
    null
  );
});

test("an explicit false blocks", () => {
  const blocking = klass({ allowStudentMultipleBoardsPerTemplate: false });
  assert.equal(
    boardLimitError({ me: "s1", klass: blocking, existingCount: 1 }),
    BOARD_LIMIT_ERROR
  );
});

test("class staff and admins are never limited", () => {
  for (const me of ["teacher", "coteacher", "mentor"]) {
    assert.equal(
      boardLimitError({ me, klass: klass(), existingCount: 2 }),
      null
    );
  }
  assert.equal(
    boardLimitError({
      me: "s1",
      isAdmin: true,
      klass: klass(),
      existingCount: 2,
    }),
    null
  );
});

test("no class means no limit", () => {
  assert.equal(
    boardLimitError({ me: "s1", klass: null, existingCount: 5 }),
    null
  );
});
