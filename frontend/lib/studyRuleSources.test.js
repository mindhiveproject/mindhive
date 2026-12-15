// Run with: node --test lib/studyRuleSources.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const { taskRuleVariables, operatorsFor } = require("./studyRuleSources");
const { evaluateRule } = require("./studyRules");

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
    variables.map((v) => [v.variable, v.kind, v.label, v.description]),
    [
      ["score", "declared", "score", "Points"],
      ["accuracy", "declared", "accuracy", ""],
    ]
  );
});

test("descriptions come in the researcher's language when the task has them", () => {
  const task = {
    settings: {
      aggregateVariables: JSON.stringify([
        { varName: "meanRT", varDesc: "<p>Mean reaction time (ms)</p>" },
        { varName: "errors", varDesc: "Number of errors" },
      ]),
    },
    i18nContent: {
      "es-es": {
        settings: {
          aggregateVariables: JSON.stringify([
            { varName: "meanRT", varDesc: "<p>Tiempo medio de reacción (ms)</p>" },
            { varName: "errors", varDesc: "" },
          ]),
        },
      },
    },
  };
  const describe = (locale) =>
    taskRuleVariables(task, { locale }).map((v) => [v.label, v.description]);
  assert.deepEqual(describe("es-es"), [
    ["meanRT", "<p>Tiempo medio de reacción (ms)</p>"],
    ["errors", "Number of errors"],
  ]);
  assert.deepEqual(describe("en-us"), [
    ["meanRT", "<p>Mean reaction time (ms)</p>"],
    ["errors", "Number of errors"],
  ]);
  assert.deepEqual(describe(undefined), describe("en-us"));
  // documented only through the admin documentation page: in the language
  // copies, the task's own settings empty
  const adminOnly = {
    settings: { aggregateVariables: "[]" },
    i18nContent: {
      "en-us": {
        settings: {
          aggregateVariables: JSON.stringify([
            { varName: "meanRT", varDesc: "Mean reaction time" },
            { varName: "accuracy", varDesc: "Share correct" },
          ]),
        },
      },
      "es-es": {
        settings: {
          aggregateVariables: JSON.stringify([{ varName: "meanRT", varDesc: "Tiempo medio" }]),
        },
      },
    },
  };
  assert.deepEqual(
    taskRuleVariables(adminOnly, { locale: "es-es" }).map((v) => [v.variable, v.description]),
    [
      ["meanRT", "Tiempo medio"],
      ["accuracy", "Share correct"],
    ]
  );
  assert.deepEqual(
    taskRuleVariables(adminOnly, { locale: "fr-fr" }).map((v) => v.variable),
    ["meanRT", "accuracy"]
  );
  // stored as text, as some tasks have it
  assert.deepEqual(
    taskRuleVariables({ ...task, i18nContent: JSON.stringify(task.i18nContent) }, { locale: "es-es" })[0]
      .description,
    "<p>Tiempo medio de reacción (ms)</p>"
  );
});

test("options keep the survey's numbering, empty entries included", () => {
  const gappy = [
    {
      page: [
        { id: 3, type: "select", header: "Pet", name: "pet", options: ["", "Cat", "Dog"], question: "Which pet do you have?" },
        { id: 4, type: "checkbox", header: "Sports", name: "sports", options: ["Chess", "", "Golf"] },
        { id: 5, type: "likert", header: "Agree", name: "agree", items: ["", "Fun"], options: ["No", "", "Yes"] },
      ],
    },
  ];
  const variables = taskRuleVariables({
    parameters: [{ name: "pages", value: JSON.stringify(gappy) }],
  });
  assert.deepEqual(variables.map((v) => v.variable), [
    "pet",
    "sports-1-chess",
    "sports-3-golf",
    "agree-2-fun",
  ]);
  const [pet, , , agree] = variables;
  assert.equal(pet.description, "Which pet do you have?");
  assert.deepEqual(pet.options, ["Cat", "Dog"]);
  assert.deepEqual(pet.answers, [
    { text: "Cat", position: 2, answer: "1-3-2-cat" },
    { text: "Dog", position: 3, answer: "1-3-3-dog" },
  ]);
  assert.deepEqual(
    agree.answers.map((a) => a.answer),
    ["1-no", "3-yes"]
  );
  // what the tester would send is what a rule on the option matches
  const rule = { operator: "equals", value: "Dog", format: "surveyOption" };
  assert.equal(evaluateRule(rule, pet.answers[1].answer), true);
  assert.equal(evaluateRule(rule, pet.answers[0].answer), false);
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
