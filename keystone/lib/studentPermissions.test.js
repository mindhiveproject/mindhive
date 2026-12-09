const test = require("node:test");
const assert = require("node:assert/strict");
const {
  PERMISSION_KEYS,
  studentPermission,
  classesAllow,
} = require("./studentPermissions");

const p = (id) => ({ id });
const klass = (settings, id = "c1") => ({
  id,
  settings,
  creator: p("teacher"),
  teachingTeam: [p("coteacher")],
  mentors: [p("mentor")],
});
const DATASETS = PERMISSION_KEYS.datasetSharing;
const JOURNALS = PERMISSION_KEYS.journalSharing;

test("dataset sharing is on until a teacher turns it off", () => {
  assert.equal(studentPermission(klass({}), DATASETS), true);
  assert.equal(
    studentPermission(klass({ allowStudentDatasetSharing: false }), DATASETS),
    false
  );
});

test("journal sharing is off until a teacher turns it on", () => {
  assert.equal(studentPermission(klass({}), JOURNALS), false);
  assert.equal(
    studentPermission(klass({ allowStudentJournalSharing: true }), JOURNALS),
    true
  );
});

test("settings stored as a JSON string are read", () => {
  assert.equal(
    studentPermission(
      klass(JSON.stringify({ allowStudentDatasetSharing: false })),
      DATASETS
    ),
    false
  );
});

test("a student in a class that keeps datasets private may not share", () => {
  assert.equal(
    classesAllow({
      me: "s1",
      classes: [klass({ allowStudentDatasetSharing: false })],
      key: DATASETS,
    }),
    false
  );
});

test("staff and admins always may", () => {
  const classes = [klass({ allowStudentDatasetSharing: false })];
  for (const me of ["teacher", "coteacher", "mentor"]) {
    assert.equal(classesAllow({ me, classes, key: DATASETS }), true);
  }
  assert.equal(
    classesAllow({ me: "x", isAdmin: true, classes, key: DATASETS }),
    true
  );
});

test("no class: allowed", () => {
  assert.equal(classesAllow({ me: "s1", classes: [], key: DATASETS }), true);
});

test("one class that allows it is enough", () => {
  assert.equal(
    classesAllow({
      me: "s1",
      classes: [
        klass({ allowStudentDatasetSharing: false }),
        klass({}, "c2"),
      ],
      key: DATASETS,
    }),
    true
  );
});
