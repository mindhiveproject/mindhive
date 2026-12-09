// Run with: node --test lib/studyPath.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  stepsFrom,
  getNextSteps,
  stepsAfterUpdate,
  reachesTask,
  pathBranchLabels,
} = require("./studyPath");
const { routingValuesFor } = require("./studyRules");

const now = () => 1000;
const task = (id) => ({ id, type: "my-node", componentID: `c-${id}`, testId: `t-${id}` });
const firstCondition = ({ conditions }) => ({
  conditionName: conditions[0].name,
  conditionLabel: conditions[0].label,
});
const secondCondition = ({ conditions }) => ({
  conditionName: conditions[1].name,
  conditionLabel: conditions[1].label,
});
const ids = (steps) => steps.map((s) => [s.type, s.id, s.branchName || s.conditionName]);

// start → survey → rule ─ gamers → g → g2
//                       └ otherwise → o
const ruleBlock = (rule, id = "r") => ({
  id,
  type: "rule",
  name: "Conditional branching",
  branches: [
    { name: "gamers", label: "Gamers", rule, flow: [task("g"), task("g2")] },
    { name: "otherwise", label: "Everyone else", isDefault: true, flow: [task("o")] },
  ],
});
const gamesRule = { source: "survey", variable: "games", operator: "equals", value: "Yes" };
const flow = [{ id: "a", type: "my-anchor" }, task("survey"), ruleBlock(gamesRule)];

// what Manager does when a task finishes: mark it, keep its routing values,
// then walk on with the updated path
function finish(path, blockId, aggregated, selectCondition = firstCondition, studyFlow = flow) {
  const routingValues = routingValuesFor({ flow: studyFlow, blockId, aggregated });
  const updated = path.map((step) =>
    step.id === blockId
      ? { ...step, finished: true, ...(routingValues ? { routingValues } : {}) }
      : step
  );
  return updated.concat(
    getNextSteps({ flow: studyFlow, path: updated, selectCondition, now })
  );
}

test("a new participant starts with the registration and the first task", () => {
  assert.deepEqual(ids(stepsFrom({ flow, selectCondition: firstCondition, now })), [
    ["registration", "a", undefined],
    ["task", "survey", undefined],
  ]);
});

test("the answer chooses the branch, and only tested answers are kept", () => {
  const start = stepsFrom({ flow, selectCondition: firstCondition, now });
  const path = finish(start, "survey", { games: "yes", email: "a@b.c" });
  assert.deepEqual(ids(path), [
    ["registration", "a", undefined],
    ["task", "survey", undefined],
    ["routing", "r", "gamers"],
    ["task", "g", undefined],
  ]);
  assert.deepEqual(path[1].routingValues, { games: "yes" });
  const routing = path[2];
  assert.equal(routing.branchLabel, "Gamers");
  assert.equal(routing.routingValue, "yes");
  assert.equal(routing.branches, undefined);
  assert.equal(routing.timestampRun, 1000);

  const next = finish(path, "g", {});
  assert.deepEqual(ids(next.slice(4)), [["task", "g2", undefined]]);
  assert.deepEqual(getNextSteps({ flow, path: next, selectCondition: firstCondition, now }), []);
});

test("any other answer, or none, takes the default branch", () => {
  const start = stepsFrom({ flow, selectCondition: firstCondition, now });
  [{ games: "No" }, {}, undefined].forEach((aggregated) => {
    const path = finish(start, "survey", aggregated);
    assert.deepEqual(ids(path.slice(2)), [
      ["routing", "r", "otherwise"],
      ["task", "o", undefined],
    ]);
    assert.equal(path[2].routingValue, undefined);
  });
});

test("a rule can test a block two steps back", () => {
  const longFlow = [
    { id: "a", type: "my-anchor" },
    task("survey"),
    task("between"),
    ruleBlock(gamesRule),
  ];
  let path = stepsFrom({ flow: longFlow, selectCondition: firstCondition, now });
  path = finish(path, "survey", { games: "Yes" }, firstCondition, longFlow);
  assert.deepEqual(ids(path.slice(2)), [["task", "between", undefined]]);
  path = finish(path, "between", { other: 1 }, firstCondition, longFlow);
  assert.deepEqual(ids(path.slice(3)), [
    ["routing", "r", "gamers"],
    ["task", "g", undefined],
  ]);
  assert.equal(path[2].routingValues, undefined);
});

test("a participant who comes back stays on the branch the path recorded", () => {
  const path = [
    { id: "a", type: "registration" },
    { id: "survey", type: "task", finished: true, routingValues: { games: "No" } },
    { id: "r", type: "routing", branchName: "gamers", branchLabel: "Gamers" },
    { id: "g", type: "task", finished: true },
  ];
  assert.deepEqual(ids(getNextSteps({ flow, path, selectCondition: firstCondition, now })), [
    ["task", "g2", undefined],
  ]);
});

test("between-subjects conditions work as before and stay apart from branches", () => {
  const mixed = [
    { id: "a", type: "my-anchor" },
    task("survey"),
    {
      id: "d",
      type: "design",
      conditions: [
        { name: "c1", label: "Group A", flow: [ruleBlock(gamesRule, "r1")] },
        { name: "c2", label: "Group B", flow: [task("b")] },
      ],
    },
  ];
  let path = stepsFrom({ flow: mixed, selectCondition: firstCondition, now });
  path = finish(path, "survey", { games: "Yes" }, firstCondition, mixed);
  assert.deepEqual(ids(path.slice(2)), [
    ["branching", "d", "c1"],
    ["routing", "r1", "gamers"],
    ["task", "g", undefined],
  ]);
  const branching = path.filter((s) => s.type === "branching");
  assert.deepEqual(branching.map((s) => s.conditionName), ["c1"]);
  assert.equal(path[3].conditionLabel, undefined);

  // an older path: the condition recorded by label only is still followed
  const older = [
    { id: "a", type: "registration" },
    { id: "survey", type: "task", finished: true },
    { id: "d", type: "branching", conditionLabel: "Group B" },
  ];
  assert.deepEqual(ids(getNextSteps({ flow: mixed, path: older, selectCondition: firstCondition, now })), [
    ["task", "b", undefined],
  ]);
});

test("a design block right at the start is assigned before the first task", () => {
  const designFirst = [
    { id: "a", type: "my-anchor" },
    {
      id: "d",
      type: "design",
      conditions: [
        { name: "c1", label: "A", flow: [task("x")] },
        { name: "c2", label: "B", flow: [ruleBlock(gamesRule, "r2")] },
      ],
    },
  ];
  assert.deepEqual(ids(stepsFrom({ flow: designFirst, selectCondition: firstCondition, now })), [
    ["registration", "a", undefined],
    ["branching", "d", "c1"],
    ["task", "x", undefined],
  ]);
  // a rule reached before any answer takes the default branch
  assert.deepEqual(ids(stepsFrom({ flow: designFirst, selectCondition: secondCondition, now })), [
    ["registration", "a", undefined],
    ["branching", "d", "c2"],
    ["routing", "r2", "otherwise"],
    ["task", "o", undefined],
  ]);
});

test("a block this version does not know ends the walk", () => {
  const unknown = [{ id: "a", type: "my-anchor" }, task("t1"), { id: "z", type: "future-block" }];
  const path = [{ id: "a", type: "registration" }, { id: "t1", type: "task", finished: true }];
  assert.deepEqual(getNextSteps({ flow: unknown, path, selectCondition: firstCondition, now }), []);
  assert.deepEqual(getNextSteps({ flow: undefined, path, selectCondition: firstCondition, now }), []);
});

test("blocks added after a participant finished are given to them", () => {
  const ended = [
    { id: "a", type: "registration" },
    { id: "survey", type: "task", finished: true, routingValues: { games: "Yes" } },
    { type: "end" },
  ];
  assert.deepEqual(
    ids(stepsAfterUpdate({ flow, path: ended, selectCondition: firstCondition, now })),
    [
      ["routing", "r", "gamers"],
      ["task", "g", undefined],
    ]
  );
  const designAfter = [
    { id: "a", type: "my-anchor" },
    task("survey"),
    { id: "d", type: "design", conditions: [{ name: "c1", label: "A", flow: [task("x")] }] },
  ];
  assert.deepEqual(
    ids(stepsAfterUpdate({ flow: designAfter, path: ended, selectCondition: firstCondition, now })),
    [
      ["branching", "d", "c1"],
      ["task", "x", undefined],
    ]
  );
  const taskAfter = [{ id: "a", type: "my-anchor" }, task("survey"), task("new")];
  assert.deepEqual(
    stepsAfterUpdate({ flow: taskAfter, path: ended, selectCondition: firstCondition, now }),
    [task("new")]
  );
  // the last task is inside a branch: the block after it there comes next
  const inBranch = [
    { id: "a", type: "registration" },
    { id: "survey", type: "task", finished: true },
    { id: "r", type: "routing", branchName: "gamers" },
    { id: "g2", type: "task", finished: true },
    { type: "end" },
  ];
  const grown = [
    { id: "a", type: "my-anchor" },
    task("survey"),
    {
      ...ruleBlock(gamesRule),
      branches: [
        { name: "gamers", rule: gamesRule, flow: [task("g"), task("g2"), task("g3")] },
        { name: "otherwise", isDefault: true, flow: [] },
      ],
    },
  ];
  assert.deepEqual(
    stepsAfterUpdate({ flow: grown, path: inBranch, selectCondition: firstCondition, now }),
    [task("g3")]
  );
  assert.deepEqual(
    stepsAfterUpdate({ flow, path: [{ type: "end" }], selectCondition: firstCondition, now }),
    []
  );
});

test("a branch without blocks ends the study", () => {
  // screening: everyone else stops after the survey
  const screening = [
    { id: "a", type: "my-anchor" },
    task("survey"),
    {
      ...ruleBlock(gamesRule),
      branches: [
        { name: "gamers", label: "Gamers", rule: gamesRule, flow: [task("g")] },
        { name: "otherwise", label: "Everyone else", isDefault: true, flow: [] },
      ],
    },
  ];
  const path = [{ id: "a", type: "registration" }, { id: "survey", type: "task" }];
  const after = finish(path, "survey", { games: "No" }, firstCondition, screening);
  const next = after.slice(path.length);
  // the branch is recorded, but there is no task to run
  assert.deepEqual(ids(next), [["routing", "r", "otherwise"]]);
  assert.equal(reachesTask(next), false);
  assert.equal(reachesTask([]), false);

  const gamer = finish(path, "survey", { games: "Yes" }, firstCondition, screening);
  assert.equal(reachesTask(gamer.slice(path.length)), true);

  // a rule block added after the survey whose branch for this participant
  // is empty gives them nothing new
  const ended = [
    { id: "a", type: "registration" },
    { id: "survey", type: "task", finished: true, routingValues: { games: "No" } },
    { type: "end" },
  ];
  assert.deepEqual(
    stepsAfterUpdate({ flow: screening, path: ended, selectCondition: firstCondition, now }),
    []
  );
});

test("pathBranchLabels lists the branches taken, never the conditions", () => {
  assert.deepEqual(
    pathBranchLabels([
      { type: "registration" },
      { id: "d", type: "branching", conditionLabel: "Group A" },
      { id: "r1", type: "routing", branchName: "b1", branchLabel: "Gamers" },
      { id: "r2", type: "routing", branchName: "otherwise" },
      { id: "r1", type: "routing", branchName: "b1", branchLabel: "Gamers" },
    ]),
    ["Gamers", "otherwise"]
  );
  assert.deepEqual(pathBranchLabels(undefined), []);
});
