// Run with: node --test lib/studyRuleSources.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  taskRuleVariables,
  operatorsFor,
  documentedVarType,
  documentedTypes,
} = require("./studyRuleSources");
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
    variables.map((v) => [v.variable, v.valueType, v.question, v.stable]),
    [
      ["games", "choice", "select", true],
      ["kinds-1-board-games", "yesno", "checkbox", true],
      ["kinds-2-video-games", "yesno", "checkbox", true],
      ["agree-1-i-like-puzzles", "scale", "likert", true],
      ["2-q4-how-much", "number", "vas", false],
      ["who", "text", "freeinput", true],
    ]
  );
  assert.deepEqual(variables[0].options, ["Yes", "No"]);
  assert.equal(variables[0].format, "surveyOption");
  assert.equal(variables[1].format, "checkbox");
  assert.equal(variables[3].format, undefined);
  assert.equal(variables[5].typeChangeable, true);
  assert.equal(variables[0].typeChangeable, undefined);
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
    variables.map((v) => [v.variable, v.valueType, v.label, v.description]),
    [
      ["score", null, "score", "Points"],
      ["accuracy", null, "accuracy", ""],
    ]
  );
});

test("documented types are read from any copy of the documentation", () => {
  const task = {
    settings: {
      aggregateVariables: JSON.stringify([
        { varName: "meanRT", varDesc: "ms", varType: "number" },
        { varName: "done", varType: "Yes/No" },
        { varName: "mood", varType: "colour" },
      ]),
    },
    i18nContent: {
      "es-es": {
        settings: {
          aggregateVariables: JSON.stringify([{ varName: "meanRT", varDesc: "ms (es)" }]),
        },
      },
      "en-us": {
        settings: {
          aggregateVariables: JSON.stringify([{ varName: "mood", varType: "text" }]),
        },
      },
    },
  };
  assert.deepEqual(
    taskRuleVariables(task, { locale: "es-es" }).map((v) => [v.variable, v.valueType, v.description]),
    [
      ["meanRT", "number", "ms (es)"],
      ["mood", "text", ""],
      ["done", "yesno", ""],
    ]
  );
  assert.deepEqual(
    [...documentedTypes(task, "es-es")],
    [["meanRT", "number"], ["mood", "text"], ["done", "yesno"]]
  );
  assert.equal(documentedVarType(" Numeric "), "number");
  assert.equal(documentedVarType("boolean"), "yesno");
  assert.equal(documentedVarType("choice"), null);
  assert.equal(documentedVarType(undefined), null);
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

test("operators suit the type of value", () => {
  assert.deepEqual(operatorsFor("yesno"), ["equals", "answered", "notAnswered"]);
  assert.ok(!operatorsFor("choice").includes("greaterThan"));
  assert.ok(!operatorsFor("text").includes("lessThan"));
  assert.ok(!operatorsFor("number").includes("oneOf"));
  assert.ok(operatorsFor("number").includes("lessOrEqual"));
  assert.ok(operatorsFor("scale").includes("greaterOrEqual"));
  assert.equal(operatorsFor(undefined).length, 9);
});

test("a documented name is read as the plain name the task saves", () => {
  const task = {
    settings: {
      aggregateVariables: JSON.stringify([
        { varName: "<strong> anxiety_rating </strong>", varDesc: "<p>0 to 100</p>" },
        "<em>done</em>&nbsp;",
      ]),
    },
  };
  assert.deepEqual(
    taskRuleVariables(task).map((v) => [v.variable, v.label, v.description]),
    [
      ["anxiety_rating", "anxiety_rating", "<p>0 to 100</p>"],
      ["done", "done", ""],
    ]
  );
});
