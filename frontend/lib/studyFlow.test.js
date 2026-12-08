// Run with: node --test lib/studyFlow.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const { childFlows, walkFlow, flowTasks } = require("./studyFlow");

const flow = [
  { id: "a", type: "my-anchor" },
  { id: "t1", type: "my-node" },
  {
    id: "d",
    type: "design",
    conditions: [
      {
        name: "c1",
        label: "Group A",
        flow: [
          { id: "t2", type: "my-node" },
          {
            id: "r",
            type: "rule",
            branches: [
              { name: "b1", label: "Gamers", flow: [{ id: "t3", type: "my-node" }] },
              { name: "otherwise", label: "Others", isDefault: true, flow: [] },
            ],
          },
        ],
      },
      { name: "c2", label: "Group B", flow: [{ id: "t4", type: "my-node" }] },
    ],
  },
];

test("childFlows keeps conditions and branches apart", () => {
  assert.deepEqual(
    childFlows(flow[2]).map(({ flow: f, ...meaning }) => meaning),
    [
      { conditionName: "c1", conditionLabel: "Group A" },
      { conditionName: "c2", conditionLabel: "Group B" },
    ]
  );
  const rule = flow[2].conditions[0].flow[1];
  assert.deepEqual(
    childFlows(rule).map(({ flow: f, ...meaning }) => meaning),
    [
      { branchName: "b1", branchLabel: "Gamers" },
      { branchName: "otherwise", branchLabel: "Others" },
    ]
  );
  assert.deepEqual(childFlows(flow[1]), []);
  assert.deepEqual(childFlows({ type: "rule" }), []);
  assert.deepEqual(childFlows(undefined), []);
});

test("walkFlow visits every stage depth first with its condition and branch", () => {
  const seen = [];
  walkFlow(flow, (stage, context) => seen.push([stage.id, context]));
  assert.deepEqual(seen, [
    ["a", {}],
    ["t1", {}],
    ["d", {}],
    ["t2", { conditionName: "c1", conditionLabel: "Group A" }],
    ["r", { conditionName: "c1", conditionLabel: "Group A" }],
    ["t3", { conditionName: "c1", conditionLabel: "Group A", branchName: "b1", branchLabel: "Gamers" }],
    ["t4", { conditionName: "c2", conditionLabel: "Group B" }],
  ]);
});

test("flowTasks lists the task stages with where they sit", () => {
  assert.deepEqual(
    flowTasks(flow).map(({ stage, conditionLabel, branchLabel }) => [
      stage.id,
      conditionLabel,
      branchLabel,
    ]),
    [
      ["t1", undefined, undefined],
      ["t2", "Group A", undefined],
      ["t3", "Group A", "Gamers"],
      ["t4", "Group B", undefined],
    ]
  );
  assert.deepEqual(flowTasks(undefined), []);
  assert.deepEqual(flowTasks("not a flow"), []);
});
