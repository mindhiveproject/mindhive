// Run with: node --test lib/studyRuleSources.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const { taskRuleVariables, operatorsFor } = require("./studyRuleSources");

const pages = [
  {
    page: [
      { id: "q0", type: "text", header: "Welcome" },
      { id: "q1", type: "select", header: "Do you play games?", name: "games", options: ["Yes", "No", ""] },
      { id: "q2", type: "checkbox", header: "Which ones", name: "kinds", options: ["Board games", "Video games"] },
    ],
  },
  {
    page: [
      { id: "q3", type: "likert", header: "Agree?", name: "agree", items: ["I like puzzles"], options: ["No", "Yes"] },
      { id: "q4", type: "vas", header: "How much", name: "", options: [""] },
      { id: "q5", type: "freeinput", header: "Your name", name: "who" },
    ],
  },
];

test("survey questions become the variables their answers are saved as", () => {
  const variables = taskRuleVariables({
    parameters: [{ name: "pages", value: JSON.stringify(pages) }],
  });
  assert.deepEqual(
    variables.map((v) => [v.variable, v.kind, v.stable]),
    [
      ["games", "choice", true],
      ["kinds-1-board-games", "checkbox", true],
      ["kinds-2-video-games", "checkbox", true],
      ["agree-1-i-like-puzzles", "choice", true],
      ["2-q4-how-much", "number", false],
      ["who", "text", true],
    ]
  );
  assert.deepEqual(variables[0].options, ["Yes", "No"]);
  assert.equal(variables[0].format, "surveyOption");
  assert.equal(variables[0].label, "Do you play games?");
  assert.equal(variables[1].label, "Which ones: Board games");
  assert.deepEqual(variables[3].options, ["No", "Yes"]);
});

test("a task without its own pages uses the template's", () => {
  const variables = taskRuleVariables({
    parameters: [],
    template: { parameters: [{ name: "pages", value: JSON.stringify(pages.slice(0, 1)) }] },
  });
  assert.deepEqual(variables.map((v) => v.variable), [
    "games",
    "kinds-1-board-games",
    "kinds-2-video-games",
  ]);
});

test("declared summary variables are offered too, in both formats", () => {
  const variables = taskRuleVariables({
    runtimeType: "JSPSYCH",
    jsPsychExperiment: { parameters: [] },
    settings: {
      aggregateVariables: JSON.stringify([{ varName: "score", varDesc: "Points" }, { varName: "" }]),
    },
    aggregateVariables: JSON.stringify(["accuracy", "score"]),
  });
  assert.deepEqual(
    variables.map((v) => [v.variable, v.kind, v.label]),
    [
      ["score", "declared", "score: Points"],
      ["accuracy", "declared", "accuracy"],
    ]
  );
});

test("external tasks, unreadable values and missing tasks give nothing", () => {
  assert.deepEqual(taskRuleVariables({ isExternal: true, parameters: [{ name: "pages", value: JSON.stringify(pages) }] }), []);
  assert.deepEqual(taskRuleVariables({ parameters: [{ name: "pages", value: "{oops" }], settings: { aggregateVariables: "nope" } }), []);
  assert.deepEqual(taskRuleVariables(undefined), []);
});

test("operators suit the kind of variable", () => {
  assert.deepEqual(operatorsFor("checkbox"), ["equals"]);
  assert.ok(!operatorsFor("choice").includes("greaterThan"));
  assert.ok(operatorsFor("number").includes("lessOrEqual"));
  assert.equal(operatorsFor("declared").length, 9);
});
