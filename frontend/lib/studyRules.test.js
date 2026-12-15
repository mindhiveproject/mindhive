// Run with: node --test lib/studyRules.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  valueText,
  explainRule,
  evaluateRule,
  explainBranches,
  selectBranch,
  branchFlow,
  routingVariables,
  routingValuesFor,
  pathValue,
} = require("./studyRules");

const rule = (operator, value) => ({ source: "s", variable: "v", operator, value });

test("equals and notEquals compare text trimmed and case-insensitive", () => {
  assert.equal(evaluateRule(rule("equals", "Yes"), " yes "), true);
  assert.equal(evaluateRule(rule("equals", "Yes"), "No"), false);
  assert.equal(evaluateRule(rule("notEquals", "Yes"), "No"), true);
  assert.equal(evaluateRule(rule("notEquals", "Yes"), "YES"), false);
  assert.equal(evaluateRule(rule("equals", "true"), true), true);
});

test("numbers saved as text compare as numbers", () => {
  assert.equal(evaluateRule(rule("equals", 5), "5.0"), true);
  assert.equal(evaluateRule(rule("greaterThan", 3), "5"), true);
  assert.equal(evaluateRule(rule("greaterThan", "5"), 5), false);
  assert.equal(evaluateRule(rule("greaterOrEqual", "5"), 5), true);
  assert.equal(evaluateRule(rule("lessThan", 10), "9.5"), true);
  assert.equal(evaluateRule(rule("lessOrEqual", 2), "3"), false);
});

test("a value that is not a number never passes a number comparison", () => {
  assert.equal(evaluateRule(rule("greaterThan", 3), "many"), false);
  assert.equal(evaluateRule(rule("lessThan", 3), "many"), false);
  assert.equal(evaluateRule(rule("greaterThan", "x"), 4), false);
  assert.equal(evaluateRule(rule("greaterThan", 3), [5]), false);
});

test("multiple choice answers: equals contains, oneOf overlaps, notEquals excludes", () => {
  const chosen = ["Cats", "Dogs"];
  assert.equal(evaluateRule(rule("equals", "dogs"), chosen), true);
  assert.equal(evaluateRule(rule("equals", "Fish"), chosen), false);
  assert.equal(evaluateRule(rule("oneOf", ["Fish", "Cats"]), chosen), true);
  assert.equal(evaluateRule(rule("oneOf", ["Fish"]), chosen), false);
  assert.equal(evaluateRule(rule("notEquals", "Fish"), chosen), true);
  assert.equal(evaluateRule(rule("notEquals", "Cats"), chosen), false);
  assert.equal(evaluateRule(rule("oneOf", ["a", "b"]), "B"), true);
  assert.equal(evaluateRule(rule("oneOf", "b"), "b"), true);
});

test("a missing answer only satisfies notAnswered", () => {
  [undefined, null, "", "  ", []].forEach((missing) => {
    assert.equal(evaluateRule(rule("notAnswered"), missing), true);
    assert.equal(evaluateRule(rule("answered"), missing), false);
    assert.equal(evaluateRule(rule("notEquals", "Yes"), missing), false);
    assert.equal(evaluateRule(rule("equals", ""), missing), false);
  });
  assert.equal(evaluateRule(rule("answered"), 0), true);
  assert.equal(evaluateRule(rule("answered"), false), true);
});

test("objects and unknown operators never match", () => {
  assert.equal(evaluateRule(rule("equals", "x"), { a: 1 }), false);
  assert.equal(evaluateRule(rule("contains", "x"), "x"), false);
  assert.equal(evaluateRule(null, "x"), false);
});

const branches = [
  { name: "b1", label: "Gamers", rule: { source: "s", variable: "games", operator: "equals", value: "Yes" }, flow: ["g"] },
  { name: "b2", label: "Unsure", rule: { source: "s", variable: "games", operator: "oneOf", value: ["Maybe", "Yes"] }, flow: ["u"] },
  { name: "otherwise", label: "Everyone else", isDefault: true, flow: ["e"] },
];

test("the first branch whose rule holds is taken, with the value it tested", () => {
  const valueOf = (source, variable) =>
    source === "s" && variable === "games" ? "Yes" : undefined;
  assert.deepEqual(selectBranch({ branches, valueOf }), {
    branchName: "b1",
    branchLabel: "Gamers",
    routingValue: "Yes",
  });
  assert.deepEqual(
    selectBranch({ branches, valueOf: () => "maybe" }),
    { branchName: "b2", branchLabel: "Unsure", routingValue: "maybe" }
  );
});

test("everyone else, and a missing answer, takes the default branch", () => {
  assert.deepEqual(selectBranch({ branches, valueOf: () => "No" }), {
    branchName: "otherwise",
    branchLabel: "Everyone else",
  });
  assert.deepEqual(selectBranch({ branches, valueOf: () => undefined }), {
    branchName: "otherwise",
    branchLabel: "Everyone else",
  });
  assert.deepEqual(selectBranch({ branches: [branches[0]], valueOf: () => "No" }), {});
  assert.deepEqual(selectBranch({ branches: undefined }), {});
});

test("a notAnswered rule matches without a routing value", () => {
  const list = [
    { name: "skip", label: "Skipped", rule: { source: "s", variable: "v", operator: "notAnswered" } },
    branches[2],
  ];
  assert.deepEqual(selectBranch({ branches: list, valueOf: () => undefined }), {
    branchName: "skip",
    branchLabel: "Skipped",
  });
});

test("branchFlow finds the flow by branch name", () => {
  assert.deepEqual(branchFlow(branches, { branchName: "b2" }), ["u"]);
  assert.equal(branchFlow(branches, { branchName: "nope" }), undefined);
  assert.equal(branchFlow(undefined, {}), undefined);
});

// a survey, then a rule block testing it, with a nested rule inside a condition
const flow = [
  { id: "a", type: "my-anchor" },
  { id: "survey", type: "my-node" },
  {
    id: "r1",
    type: "rule",
    branches: [
      { name: "b1", rule: { source: "survey", variable: "games", operator: "equals", value: "Yes" }, flow: [] },
      { name: "b2", rule: { source: "survey", variable: "age", operator: "greaterThan", value: 17 }, flow: [] },
      { name: "otherwise", isDefault: true, flow: [] },
    ],
  },
  {
    id: "d",
    type: "design",
    conditions: [
      {
        name: "c1",
        flow: [
          { id: "t2", type: "my-node" },
          {
            id: "r2",
            type: "rule",
            branches: [
              { name: "x", rule: { source: "t2", variable: "score", operator: "lessThan", value: 3 }, flow: [] },
              { name: "otherwise", isDefault: true, flow: [] },
            ],
          },
        ],
      },
    ],
  },
];

test("routingVariables lists the variables rules test, per block, nested too", () => {
  const variables = routingVariables(flow);
  assert.deepEqual([...variables.keys()], ["survey", "t2"]);
  assert.deepEqual([...variables.get("survey")], ["games", "age"]);
  assert.deepEqual([...variables.get("t2")], ["score"]);
  assert.equal(routingVariables(undefined).size, 0);
});

test("routingValuesFor keeps only the variables rules test", () => {
  const aggregated = { games: "Yes", age: "21", email: "secret", mood: 3 };
  assert.deepEqual(
    routingValuesFor({ flow, blockId: "survey", aggregated }),
    { games: "Yes", age: "21" }
  );
  assert.equal(routingValuesFor({ flow, blockId: "a", aggregated }), null);
  assert.equal(
    routingValuesFor({ flow, blockId: "t2", aggregated: { other: 1 } }),
    null
  );
  assert.equal(routingValuesFor({ flow, blockId: "survey", aggregated: undefined }), null);
});

test("pathValue reads the latest kept value of a block", () => {
  const path = [
    { id: "survey", type: "task", routingValues: { games: "No" } },
    { id: "other", type: "task", routingValues: { games: "Maybe" } },
    { id: "survey", type: "task", routingValues: { games: "Yes" } },
    { id: "survey", type: "task" },
  ];
  assert.equal(pathValue(path, "survey", "games"), "Yes");
  assert.equal(pathValue(path, "survey", "age"), undefined);
  assert.equal(pathValue(path, "missing", "games"), undefined);
  assert.equal(pathValue(undefined, "survey", "games"), undefined);
});

test("survey choices compare by the option, wherever the question sits", () => {
  const choice = (operator, value) => ({ ...rule(operator, value), format: "surveyOption" });
  // select: "<page>-<question id>-<option number>-<option slug>"
  assert.equal(evaluateRule(choice("equals", "Yes"), "1-lq3x2a-1-yes"), true);
  assert.equal(evaluateRule(choice("equals", "Yes"), "3-lq3x2a-4-yes"), true);
  assert.equal(evaluateRule(choice("equals", "Over 50"), "2-17-5-over-50"), true);
  assert.equal(evaluateRule(choice("equals", "50"), "2-17-5-over-50"), false);
  assert.equal(evaluateRule(choice("equals", "No"), "1-lq3x2a-1-yes"), false);
  assert.equal(evaluateRule(choice("notEquals", "No"), "1-lq3x2a-1-yes"), true);
  assert.equal(evaluateRule(choice("oneOf", ["No", "Yes"]), "1-lq3x2a-1-yes"), true);
  // likert item: "<option number>-<option slug>"
  assert.equal(evaluateRule(choice("equals", "Agree"), "4-agree"), true);
  assert.equal(evaluateRule(choice("equals", "Agree"), "5-strongly-agree"), false);
  assert.equal(evaluateRule(choice("equals", "Strongly agree"), "5-strongly-agree"), true);
  // a value saved as the option's text still matches
  assert.equal(evaluateRule(choice("equals", "Yes"), "yes"), true);
  // without the format the saved slug is just text
  assert.equal(evaluateRule(rule("equals", "Yes"), "1-lq3x2a-1-yes"), false);
});

test("valueText shows tested values as text", () => {
  assert.equal(valueText(["Cats", "Dogs"]), "Cats, Dogs");
  assert.equal(valueText(true), "true");
  assert.equal(valueText(5), "5");
  assert.equal(valueText(undefined), "");
  assert.equal(valueText({ a: 1 }), '{"a":1}');
});

test("explainRule says why a rule holds or not", () => {
  const why = (r, value) => {
    const { holds, reason, comparedAs } = explainRule(r, value);
    return [holds, reason, comparedAs];
  };
  assert.deepEqual(why(rule("equals", "Yes"), "yes"), [true, "matches", "guess"]);
  assert.deepEqual(why(rule("equals", "Yes"), "No"), [false, "noMatch", "guess"]);
  assert.deepEqual(why(rule("equals", "Yes"), undefined), [false, "missing", "guess"]);
  assert.deepEqual(why(rule("greaterOrEqual", 18), "17"), [false, "noMatch", "number"]);
  assert.deepEqual(why(rule("greaterOrEqual", 18), "5 years"), [false, "notANumber", "number"]);
  assert.deepEqual(why(rule("greaterOrEqual", 18), ["20"]), [false, "notANumber", "number"]);
  assert.deepEqual(why(rule("greaterOrEqual", "ten"), "20"), [false, "ruleNotANumber", "number"]);
  assert.deepEqual(why(rule("answered"), ""), [false, "missing", "guess"]);
  assert.deepEqual(why(rule("notAnswered"), ""), [true, "matches", "guess"]);
  assert.deepEqual(why(rule("notAnswered"), "x"), [false, "noMatch", "guess"]);
  assert.deepEqual(why(rule("contains", "x"), "x"), [false, "unknownOperator", "guess"]);
  assert.deepEqual(
    why({ ...rule("equals", "Yes"), format: "surveyOption" }, "1-3-1-yes"),
    [true, "matches", "choice"]
  );
});

test("explainBranches explains every branch and agrees with selectBranch", () => {
  const ageBranches = [
    { name: "adult", label: "Adults", rule: { source: "s", variable: "age", operator: "greaterOrEqual", value: 18 } },
    { name: "teen", label: "Teens", rule: { source: "s", variable: "age", operator: "greaterOrEqual", value: 13 } },
    { name: "none" },
    { name: "otherwise", label: "Everyone else", isDefault: true },
  ];
  const answers = (age) => (source, variable) =>
    source === "s" && variable === "age" ? age : undefined;

  const teen = explainBranches({ branches: ageBranches, valueOf: answers("15") });
  assert.deepEqual(teen.chosen, { branchName: "teen", branchLabel: "Teens", routingValue: "15" });
  assert.deepEqual(
    teen.branches.map((b) => [b.branchName, b.tested, b.explanation?.reason, b.isDefault]),
    [
      ["adult", "15", "noMatch", false],
      ["teen", "15", "matches", false],
      ["none", undefined, undefined, false],
      ["otherwise", undefined, undefined, true],
    ]
  );

  const text = explainBranches({ branches: ageBranches, valueOf: answers("fifteen") });
  assert.deepEqual(text.chosen, { branchName: "otherwise", branchLabel: "Everyone else" });
  assert.equal(text.branches[0].explanation.reason, "notANumber");

  ["15", "30", "fifteen", undefined].forEach((age) =>
    assert.deepEqual(
      selectBranch({ branches: ageBranches, valueOf: answers(age) }),
      explainBranches({ branches: ageBranches, valueOf: answers(age) }).chosen
    )
  );
  assert.deepEqual(explainBranches({ branches: ageBranches.slice(0, 1), valueOf: answers("3") }).chosen, {});
});

test("a typed rule compares only its way", () => {
  const typed = (valueType, operator, value) => ({ ...rule(operator, value), valueType });
  const why = (r, value) => {
    const { holds, reason, comparedAs } = explainRule(r, value);
    return [holds, reason, comparedAs];
  };
  // number: text that is a number counts, anything else does not
  assert.deepEqual(why(typed("number", "greaterOrEqual", 18), "18"), [true, "matches", "number"]);
  assert.deepEqual(why(typed("number", "equals", 10), "10.0"), [true, "matches", "number"]);
  assert.deepEqual(why(typed("number", "notEquals", 10), "5 years"), [false, "notANumber", "number"]);
  assert.deepEqual(why(typed("number", "equals", "ten"), 10), [false, "ruleNotANumber", "number"]);
  assert.deepEqual(why(typed("number", "equals", 1), ["1"]), [false, "notANumber", "number"]);
  assert.deepEqual(why(typed("number", "oneOf", [1, 2]), 1), [false, "operatorNotForType", "number"]);
  // text: no number guessing
  assert.deepEqual(why(typed("text", "equals", "10"), "10.0"), [false, "noMatch", "text"]);
  assert.deepEqual(why(typed("text", "equals", "Yes"), " yes "), [true, "matches", "text"]);
  assert.deepEqual(why(typed("text", "oneOf", ["a", "b"]), ["c", "B"]), [true, "matches", "text"]);
  assert.deepEqual(why(typed("text", "notEquals", "a"), ["b", "a"]), [false, "noMatch", "text"]);
  assert.deepEqual(why(typed("text", "greaterThan", "a"), "b"), [false, "operatorNotForType", "text"]);
  // yes / no, in the ways tasks save it
  [true, "true", "Yes", 1, "1"].forEach((answer) =>
    assert.equal(evaluateRule(typed("yesno", "equals", true), answer), true)
  );
  [false, "false", "no", 0, "0"].forEach((answer) =>
    assert.equal(evaluateRule(typed("yesno", "equals", false), answer), true)
  );
  assert.deepEqual(why(typed("yesno", "equals", true), "maybe"), [false, "notYesNo", "yesno"]);
  assert.deepEqual(why(typed("yesno", "equals", "perhaps"), true), [false, "ruleNotYesNo", "yesno"]);
  // scale: the position of a Likert answer
  assert.deepEqual(why(typed("scale", "greaterOrEqual", 4), "4-agree"), [true, "matches", "scale"]);
  assert.deepEqual(why(typed("scale", "greaterOrEqual", 4), "3-neutral"), [false, "noMatch", "scale"]);
  assert.deepEqual(why(typed("scale", "oneOf", [1, 5]), "5-strongly-agree"), [true, "matches", "scale"]);
  assert.deepEqual(why(typed("scale", "lessThan", 3), 2), [true, "matches", "scale"]);
  assert.deepEqual(why(typed("scale", "equals", 2), "agree"), [false, "notAnOption", "scale"]);
  // choice: the survey option, as before
  const choice = { ...typed("choice", "equals", "Dog"), format: "surveyOption" };
  assert.deepEqual(why(choice, "1-3-3-dog"), [true, "matches", "choice"]);
  assert.deepEqual(why(typed("choice", "greaterThan", 1), "2"), [false, "operatorNotForType", "choice"]);
  // every type: no answer only matches "was not answered"
  ["number", "text", "yesno", "choice", "scale"].forEach((valueType) => {
    assert.equal(evaluateRule(typed(valueType, "notAnswered"), undefined), true);
    assert.equal(evaluateRule(typed(valueType, "answered"), ""), false);
  });
  // an unknown type is a rule without one
  assert.deepEqual(why(typed("colour", "equals", 5), "5.0"), [true, "matches", "guess"]);
});

test("a rule saved with a formatted variable name reads the plain one", () => {
  const namedBranches = [
    {
      name: "high",
      rule: {
        source: "b1",
        variable: "<strong> anxiety_rating </strong>",
        valueType: "number",
        operator: "greaterThan",
        value: 53,
      },
    },
    { name: "rest", isDefault: true },
  ];
  const answers = { b1: { anxiety_rating: 60 } };
  const valueOf = (source, variable) => answers[source]?.[variable];
  assert.equal(selectBranch({ branches: namedBranches, valueOf }).branchName, "high");
  answers.b1.anxiety_rating = 40;
  assert.equal(selectBranch({ branches: namedBranches, valueOf }).branchName, "rest");
  const ruleFlow = [{ type: "rule", branches: namedBranches }];
  assert.deepEqual(
    routingValuesFor({
      flow: ruleFlow,
      blockId: "b1",
      aggregated: { anxiety_rating: 60, other: 1 },
    }),
    { anxiety_rating: 60 }
  );
});
