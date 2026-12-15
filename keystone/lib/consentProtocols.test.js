const test = require("node:test");
const assert = require("node:assert/strict");
const {
  classConsentLevel,
  studyConsentRules,
  checkCopyRequest,
  checkOwnProtocol,
  classConsentRules,
  copySettings,
  checkStudentAttach,
  copyStateOf,
  isStudentSession,
  relationInputIds,
  sameJson,
} = require("./consentProtocols");

const p = (id) => ({ id });
const klass = (id, level, extra = {}) => ({
  id,
  title: `Class ${id}`,
  settings: level ? { consentProtocolLevel: level } : {},
  creator: p("teacher"),
  teachingTeam: [p("coteacher")],
  students: [p("student")],
  ...extra,
});

test("classConsentLevel defaults to off and reads JSON strings", () => {
  assert.equal(classConsentLevel({ settings: {} }), "off");
  assert.equal(classConsentLevel({ settings: { consentProtocolLevel: "nope" } }), "off");
  assert.equal(
    classConsentLevel({ settings: JSON.stringify({ consentProtocolLevel: "team-locked" }) }),
    "team-locked"
  );
});

test("studyConsentRules keeps the most conservative rule of each kind", () => {
  const rules = studyConsentRules([
    klass("a", "team-public-locked"),
    klass("b", "team-editable"),
  ]);
  assert.equal(rules.enabled, true);
  assert.equal(rules.allowsPublic, false);
  assert.equal(rules.allowsEdits, false);
  assert.deepEqual(rules.limitedBy.map((c) => c.id).sort(), ["a", "b"]);

  const off = studyConsentRules([klass("a", "team-public-editable"), klass("b")]);
  assert.equal(off.enabled, false);
  assert.deepEqual(off.limitedBy.map((c) => c.id), ["b"]);

  assert.equal(studyConsentRules([]).enabled, false);
  assert.deepEqual(studyConsentRules([klass("a")]).limitedBy, []);
});

test("checkCopyRequest: teaching-team protocols of the class, public by level", () => {
  const shared = { id: "s", class: p("a"), author: p("coteacher") };
  const classmate = { id: "m", class: p("a"), author: p("other") };
  const pub = { id: "pub", public: true, author: p("someone") };

  assert.equal(checkCopyRequest({ source: shared, klass: klass("a", "team-locked"), userId: "student" }).ok, true);
  assert.equal(checkCopyRequest({ source: shared, klass: klass("a"), userId: "student" }).ok, false);
  assert.equal(checkCopyRequest({ source: shared, klass: klass("a", "team-locked"), userId: "outsider" }).ok, false);
  assert.equal(checkCopyRequest({ source: classmate, klass: klass("a", "team-public-editable"), userId: "student" }).ok, false);
  assert.equal(checkCopyRequest({ source: pub, klass: klass("a", "team-editable"), userId: "student" }).ok, false);
  const pubOk = checkCopyRequest({ source: pub, klass: klass("a", "team-public-locked"), userId: "student" });
  assert.equal(pubOk.ok, true);
  assert.equal(pubOk.fromPublic, true);
});

test("copySettings approves locked copies only", () => {
  const source = { settings: { eligibility: { groups: ["adults"] }, review: { status: "approved" } } };
  const locked = copySettings({ source, locked: true, fromPublic: false, now: "t", sections: { adult: {} } });
  assert.equal(locked.review.status, "approved");
  assert.equal(locked.review.autoApproved, true);
  assert.deepEqual(locked.eligibility, { groups: ["adults"] });
  assert.deepEqual(locked.copy, { copiedAt: "t", fromPublic: false, locked: true });

  const editable = copySettings({ source, locked: false, fromPublic: true, now: "t" });
  assert.equal(editable.review, undefined);
  assert.equal(editable.copy.fromPublic, true);
});

test("checkStudentAttach", () => {
  const classes = [klass("a", "team-locked")];
  const approvedCopy = {
    title: "Mine",
    author: p("student"),
    class: p("a"),
    copiedFrom: p("s"),
    settings: { review: { status: "approved" }, copy: { fromPublic: false } },
  };
  assert.equal(checkStudentAttach({ consent: approvedCopy, classes, userId: "student" }).ok, true);

  // not mine
  assert.equal(checkStudentAttach({ consent: approvedCopy, classes, userId: "other" }).ok, false);
  // class off
  assert.equal(checkStudentAttach({ consent: approvedCopy, classes: [klass("a")], userId: "student" }).ok, false);
  // approval is class-scoped
  assert.equal(
    checkStudentAttach({ consent: { ...approvedCopy, class: p("b") }, classes, userId: "student" }).ok,
    false
  );
  // not approved
  assert.equal(
    checkStudentAttach({ consent: { ...approvedCopy, settings: { copy: {} } }, classes, userId: "student" }).ok,
    false
  );
  // public copy needs a public level on every class
  const publicCopy = { ...approvedCopy, settings: { review: { status: "approved" }, copy: { fromPublic: true } } };
  assert.equal(checkStudentAttach({ consent: publicCopy, classes, userId: "student" }).ok, false);
  assert.equal(
    checkStudentAttach({ consent: publicCopy, classes: [klass("a", "team-public-locked")], userId: "student" }).ok,
    true
  );
  // a protocol the student wrote: only where every class allows it
  const ownWork = { ...approvedCopy, copiedFrom: null, settings: { review: { status: "approved" } } };
  assert.equal(checkStudentAttach({ consent: ownWork, classes, userId: "student" }).ok, false);
  assert.equal(
    checkStudentAttach({ consent: ownWork, classes: [klass("a", "team-public-editable")], userId: "student" }).ok,
    false
  );
  const ownClass = (id) =>
    klass(id, null, {
      settings: { consentProtocolLevel: "team-editable", studentsWriteOwnConsent: true },
    });
  assert.equal(checkStudentAttach({ consent: ownWork, classes: [ownClass("a")], userId: "student" }).ok, true);
  assert.equal(
    checkStudentAttach({
      consent: ownWork,
      classes: [ownClass("a"), klass("b", "team-editable")],
      userId: "student",
    }).ok,
    false
  );
  // a copy whose original was deleted is still a copy
  const orphanCopy = { ...approvedCopy, copiedFrom: null };
  assert.equal(checkStudentAttach({ consent: orphanCopy, classes, userId: "student" }).ok, true);
});

test("copyStateOf", () => {
  assert.equal(copyStateOf({ settings: {}, copiedFromId: null }), null);
  assert.equal(copyStateOf({ settings: { copy: {} }, copiedFromId: "s" }), "same");
  assert.equal(
    copyStateOf({ settings: { copy: { editedAt: "2026-01-02" } }, copiedFromId: "s", sourceUpdatedAt: "2026-01-01" }),
    "edited"
  );
  assert.equal(
    copyStateOf({ settings: { copy: { editedAt: "2026-01-02" } }, copiedFromId: "s", sourceUpdatedAt: "2026-01-03" }),
    "edited-source-changed"
  );
  // source deleted
  assert.equal(copyStateOf({ settings: { copy: {} }, copiedFromId: null }), "edited");
});

test("helpers", () => {
  assert.equal(isStudentSession({ data: { permissions: [{ name: "STUDENT" }] } }), true);
  assert.equal(
    isStudentSession({ data: { permissions: [{ name: "STUDENT" }, { name: "TEACHER" }] } }),
    false
  );
  assert.deepEqual(relationInputIds({ connect: [p("a")], set: p("b") }), ["a", "b"]);
  assert.deepEqual(relationInputIds(null), []);
  assert.equal(sameJson('{"a":1}', { a: 1 }), true);
});

test("own protocols: editable levels with the class setting, one per class", () => {
  const withOwn = (level) =>
    klass("a", null, { settings: { consentProtocolLevel: level, studentsWriteOwnConsent: true } });
  assert.equal(classConsentRules(withOwn("team-editable")).allowsOwn, true);
  assert.equal(classConsentRules(withOwn("team-public-editable")).allowsOwn, true);
  // no review at the locked levels, so no own protocols either
  assert.equal(classConsentRules(withOwn("team-locked")).allowsOwn, false);
  assert.equal(classConsentRules(klass("a", "team-editable")).allowsOwn, false);
  assert.equal(
    classConsentRules({
      settings: JSON.stringify({ consentProtocolLevel: "team-editable", studentsWriteOwnConsent: true }),
    }).allowsOwn,
    true
  );

  const rules = studyConsentRules([withOwn("team-editable"), klass("b", "team-editable")]);
  assert.equal(rules.allowsOwn, false);
  assert.deepEqual(rules.limitedBy.map((c) => c.id), ["b"]);

  const ok = (args) => checkOwnProtocol({ klass: withOwn("team-editable"), userId: "student", existingOwn: 0, ...args }).ok;
  assert.equal(ok({}), true);
  assert.equal(ok({ existingOwn: 1 }), false);
  assert.equal(ok({ userId: "outsider" }), false);
  assert.equal(ok({ klass: klass("a", "team-editable") }), false);
  assert.equal(ok({ klass: null }), false);
});
