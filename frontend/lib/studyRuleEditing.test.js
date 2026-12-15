const test = require("node:test");
const assert = require("node:assert/strict");

const {
  inferValueType,
  ruleTypeFor,
  typeChoices,
  valueAs,
  retypeRule,
  typedRule,
  editRule,
  ruleForVariable,
  ruleWithOperator,
  describeReportedValues,
  suggestedType,
  ruleForReported,
} = require("./studyRuleEditing");
const { explainRule } = require("./studyRules");

const likert = {
  variable: "agree-1-i-like-puzzles",
  valueType: "scale",
  answers: [
    { text: "Disagree", position: 1, answer: "1-disagree" },
    { text: "Neutral", position: 2, answer: "2-neutral" },
    { text: "Agree", position: 3, answer: "3-agree" },
  ],
};
const freeText = { variable: "age", valueType: "text", typeChangeable: true };
const checkbox = { variable: "kinds-1-board", valueType: "yesno", format: "checkbox" };
const undocumented = { variable: "score", valueType: null };

test("a rule without a type is shown with a guessed one", () => {
  assert.equal(inferValueType({ operator: "greaterThan", value: "x" }), "number");
  assert.equal(inferValueType({ operator: "oneOf", value: ["1", "2"] }), "text");
  assert.equal(inferValueType({ operator: "equals", value: false }), "yesno");
  assert.equal(inferValueType({ operator: "equals", value: "10" }), "number");
  assert.equal(inferValueType({ operator: "equals", value: "ten" }), "text");
  assert.equal(inferValueType({}), "number");
});

test("the task's type wins unless the researcher may change it", () => {
  assert.equal(ruleTypeFor({ valueType: "text" }, likert), "scale");
  assert.equal(ruleTypeFor({ valueType: "number" }, freeText), "number");
  assert.equal(ruleTypeFor({}, freeText), "text");
  assert.equal(ruleTypeFor({ valueType: "yesno" }, undocumented), "yesno");
  assert.equal(ruleTypeFor({ value: "7" }, undefined), "number");
  assert.deepEqual(typeChoices(likert), []);
  assert.deepEqual(typeChoices(freeText), ["text", "number"]);
  assert.deepEqual(typeChoices(undocumented), ["number", "text", "yesno"]);
  assert.deepEqual(typeChoices(undefined), ["number", "text", "yesno"]);
});

test("values are converted to the type, or dropped", () => {
  assert.equal(valueAs("number", " 12.5 "), 12.5);
  assert.equal(valueAs("number", "12 years"), undefined);
  assert.equal(valueAs("yesno", "yes"), true);
  assert.equal(valueAs("yesno", "maybe"), undefined);
  assert.equal(valueAs("scale", "agree", likert), 3);
  assert.equal(valueAs("scale", "2", likert), 2);
  assert.equal(valueAs("scale", "Strongly", likert), undefined);
  assert.equal(valueAs("text", 10), "10");
});

test("a legacy Likert rule becomes a scale rule on its option's place", () => {
  const legacy = {
    source: "b1",
    variable: likert.variable,
    operator: "oneOf",
    value: ["Neutral", "Agree"],
    format: "surveyOption",
  };
  const typed = typedRule(legacy, likert);
  assert.deepEqual(typed, {
    source: "b1",
    variable: likert.variable,
    operator: "oneOf",
    value: [2, 3],
    valueType: "scale",
    valueLabel: ["Neutral", "Agree"],
  });
  // and still matches what the survey saved
  assert.equal(explainRule(typed, "3-agree").holds, true);
  assert.equal(explainRule(typed, "1-disagree").holds, false);
});

test("a typed rule is left as it is", () => {
  const rule = { variable: "age", valueType: "number", operator: "lessThan", value: 18 };
  assert.equal(typedRule(rule, freeText), rule);
  assert.deepEqual(typedRule({}, freeText), {});
});

test("changing the type keeps what fits", () => {
  const rule = { variable: "age", valueType: "text", operator: "equals", value: "18" };
  assert.deepEqual(retypeRule(rule, "number", freeText), {
    variable: "age",
    valueType: "number",
    operator: "equals",
    value: 18,
  });
  const list = { variable: "age", valueType: "text", operator: "oneOf", value: ["a"] };
  const asNumber = retypeRule(list, "number", freeText);
  assert.equal(asNumber.operator, "equals");
  assert.equal(asNumber.value, undefined);
  assert.equal(retypeRule({ variable: "done" }, "yesno").value, true);
});

test("choosing a variable starts a rule of its type", () => {
  const rule = { source: "b1", variable: "old", operator: "answered", valueType: "number" };
  assert.deepEqual(ruleForVariable(rule, checkbox.variable, checkbox), {
    source: "b1",
    variable: checkbox.variable,
    operator: "equals",
    value: true,
    valueType: "yesno",
    format: "checkbox",
  });
  const scale = ruleForVariable({ source: "b1", operator: "greaterThan" }, likert.variable, likert);
  assert.equal(scale.operator, "greaterThan");
  assert.equal(scale.valueType, "scale");
  assert.equal(ruleForVariable({ source: "b1" }, "score", undocumented).valueType, "number");
});

test("edits keep the rule typed and the scale's labels in step", () => {
  const rule = { source: "b1", variable: likert.variable, valueType: "scale", operator: "equals", value: 1 };
  const edited = editRule(rule, { value: 3 }, likert);
  assert.equal(edited.valueLabel, "Agree");
  const listed = ruleWithOperator(edited, "oneOf", likert);
  assert.deepEqual([listed.value, listed.valueLabel], [[3], ["Agree"]]);
  const answered = ruleWithOperator(listed, "answered", likert);
  assert.equal(answered.value, undefined);
  assert.equal(answered.valueLabel, undefined);
  // a legacy rule gets its type with the first edit
  const legacy = { source: "b1", variable: "score", operator: "equals", value: "10" };
  assert.deepEqual(editRule(legacy, { operator: "greaterThan" }, undocumented), {
    source: "b1",
    variable: "score",
    operator: "greaterThan",
    value: 10,
    valueType: "number",
  });
});

test("a preview's values are listed with their kind as they arrived", () => {
  assert.deepEqual(
    describeReportedValues({ age: "14", score: 14, done: true, picks: ["a"], meta: null }),
    [
      { variable: "age", value: "14", type: "text" },
      { variable: "score", value: 14, type: "number" },
      { variable: "done", value: true, type: "yesno" },
      { variable: "picks", value: ["a"], type: "list" },
      { variable: "meta", value: null, type: "other" },
    ]
  );
  assert.deepEqual(describeReportedValues(undefined), []);
  assert.deepEqual(describeReportedValues([1, 2]), []);
});

test("a reported value that does not fit the rule's type suggests another", () => {
  const text = { variable: "age", valueType: "text", operator: "equals" };
  assert.equal(suggestedType({ ...text, value: "18" }, "14"), "number");
  assert.equal(suggestedType(text, 14), "number");
  assert.equal(suggestedType({ ...text, value: "adult" }, "14"), null);
  assert.equal(suggestedType({ ...text, operator: "oneOf" }, "14"), null);
  assert.equal(suggestedType({ valueType: "number", value: 18 }, "14 years"), "text");
  assert.equal(suggestedType({ valueType: "number", value: 18 }, " 14 "), null);
  assert.equal(suggestedType({ valueType: "number" }, true), "yesno");
  assert.equal(suggestedType({ valueType: "yesno", value: true }, "maybe"), "text");
  assert.equal(suggestedType({ valueType: "yesno", value: true }, "yes"), null);
  assert.equal(suggestedType({ valueType: "scale", value: 2 }, "3-agree"), null);
  assert.equal(suggestedType(text, undefined), null);
});

test("a reported value starts a rule of the kind it came as", () => {
  assert.deepEqual(ruleForReported("b1", { variable: "rt", value: "512", type: "text" }), {
    source: "b1",
    variable: "rt",
    valueType: "number",
    operator: "equals",
  });
  assert.equal(ruleForReported("b1", { variable: "w", value: "red", type: "text" }).valueType, "text");
  assert.deepEqual(ruleForReported("b1", { variable: "ok", value: false, type: "yesno" }), {
    source: "b1",
    variable: "ok",
    valueType: "yesno",
    operator: "equals",
    value: true,
  });
});
