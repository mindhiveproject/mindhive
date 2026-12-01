const test = require("node:test");
const assert = require("node:assert/strict");
const { planStudyColumnNames } = require("./studyColumnNames");

const components = [
  { testId: "stroop-v1", subtitle: "Stroop" },
  { testId: "flanker-v1", subtitle: "Flanker" },
];

test("the task first in the flow keeps the plain name, whatever order results arrive in", () => {
  // counterbalanced: this participant did Flanker first
  const nameFor = planStudyColumnNames({
    rows: [
      { testVersion: "flanker-v1", fields: ["score", "rt"] },
      { testVersion: "stroop-v1", fields: ["score"] },
    ],
    components,
  });
  assert.equal(nameFor("stroop-v1", "score"), "score");
  assert.equal(nameFor("flanker-v1", "score"), "score_Flanker");
  assert.equal(nameFor("flanker-v1", "rt"), "rt");
});

test("names do not depend on values (a 0 no longer lets a task overwrite another)", () => {
  const nameFor = planStudyColumnNames({
    rows: [
      { testVersion: "stroop-v1", fields: ["score"] },
      { testVersion: "flanker-v1", fields: ["score"] },
    ],
    components,
  });
  assert.notEqual(nameFor("stroop-v1", "score"), nameFor("flanker-v1", "score"));
});

test("reserved columns and tasks no longer in the flow are suffixed", () => {
  const nameFor = planStudyColumnNames({
    rows: [
      { testVersion: "old-v0", fields: ["score"] },
      { testVersion: "stroop-v1", fields: ["score", "condition"] },
    ],
    components,
    reserved: ["participant", "condition"],
  });
  assert.equal(nameFor("stroop-v1", "score"), "score");
  assert.equal(nameFor("stroop-v1", "condition"), "condition_Stroop");
  assert.equal(nameFor("old-v0", "score"), "score_old-v0");
});

test("a suffixed name that already exists gets the task id as well", () => {
  const nameFor = planStudyColumnNames({
    rows: [
      { testVersion: "stroop-v1", fields: ["score", "score_Flanker"] },
      { testVersion: "flanker-v1", fields: ["score"] },
    ],
    components,
  });
  assert.equal(nameFor("flanker-v1", "score"), "score_Flanker_flanker-v1");
});
