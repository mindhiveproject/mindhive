// Conditional branching at run time: which branch of a rule block a
// participant follows, decided from answers given in earlier blocks.
//
// A branch's rule is { source, variable, operator, value, format }:
// `source` is the id of the task block whose answer is tested (a block id,
// not a task id, since one task can be in a study twice) and `variable` a key
// of that block's summary (`aggregated`). `format: "surveyOption"` marks a
// choice of a MindHive survey (see lib/studyRuleSources.js): the survey saves
// a choice as "<page>-<question id>-<option number>-<option slug>" (a Likert
// item as "<option number>-<option slug>"), and the rule's value is the
// option's text, so only the slug is compared and moving the question or its
// options keeps the rule working. Branches are tried in order and the first
// whose rule holds is taken; the default branch (isDefault, last) takes
// everyone else.
//
// Answers are read from the participant's path: when a task finishes, its
// step keeps the values that rules of the study test
// (`routingValues: { variable: value }`, see routingValuesFor). Nothing else
// from the answers is stored there. Plain CommonJS for node:test.

const { LEGACY_TYPES } = require("./studyGraph/constants");
const { walkFlow } = require("./studyFlow");

function isMissing(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
  );
}

// A plain value (text, number, true/false) as text to compare: trimmed and
// case-insensitive. Objects are not compared.
function asText(value) {
  if (["string", "number", "boolean"].includes(typeof value)) {
    return String(value).trim().toLowerCase();
  }
  return null;
}

// A number, or a text that is one (lab.js reports numbers as text); else NaN
function asNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

/** An option's slug as the MindHive survey builder writes it. */
function surveySlug(text) {
  return String(text).toLowerCase().split(" ").join("-");
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Whether a saved survey choice is the option with this text
function isSurveyOption(answer, optionText) {
  if (typeof answer !== "string" || asText(optionText) === null) return false;
  const slug = surveySlug(String(optionText).trim());
  if (!slug) return false;
  return new RegExp(`(^|-)\\d+-${escapeRegExp(slug)}$`).test(answer.trim().toLowerCase());
}

function sameValue(a, b) {
  const textA = asText(a);
  const textB = asText(b);
  if (textA === null || textB === null) return false;
  if (textA === textB) return true;
  const numberA = asNumber(a);
  const numberB = asNumber(b);
  return Number.isFinite(numberA) && Number.isFinite(numberB) && numberA === numberB;
}

// The answers of a value: the items of a multiple choice answer, else itself
const answersOf = (value) => (Array.isArray(value) ? value : [value]);

function compareNumbers(value, ruleValue, compare) {
  if (Array.isArray(value)) return false;
  const a = asNumber(value);
  const b = asNumber(ruleValue);
  return Number.isFinite(a) && Number.isFinite(b) && compare(a, b);
}

/**
 * Whether a rule holds for a value. A missing value (the block did not run,
 * or did not save the variable) only satisfies "notAnswered". For a multiple
 * choice answer (an array) "equals" means one of the choices is the value,
 * "oneOf" that a choice is in the list, "notEquals" that none is the value.
 */
function evaluateRule(rule, value) {
  const operator = rule?.operator;
  if (operator === "answered") return !isMissing(value);
  if (operator === "notAnswered") return isMissing(value);
  if (isMissing(value)) return false;
  const ruleValue = rule?.value;
  const same =
    rule?.format === "surveyOption"
      ? (answer, item) => isSurveyOption(answer, item) || sameValue(answer, item)
      : sameValue;
  switch (operator) {
    case "equals":
      return answersOf(value).some((answer) => same(answer, ruleValue));
    case "notEquals":
      return !answersOf(value).some((answer) => same(answer, ruleValue));
    case "oneOf": {
      const list = Array.isArray(ruleValue) ? ruleValue : [ruleValue];
      return answersOf(value).some((answer) =>
        list.some((item) => same(answer, item))
      );
    }
    case "greaterThan":
      return compareNumbers(value, ruleValue, (a, b) => a > b);
    case "greaterOrEqual":
      return compareNumbers(value, ruleValue, (a, b) => a >= b);
    case "lessThan":
      return compareNumbers(value, ruleValue, (a, b) => a < b);
    case "lessOrEqual":
      return compareNumbers(value, ruleValue, (a, b) => a <= b);
    default:
      return false;
  }
}

/**
 * The branch a participant follows: { branchName, branchLabel } plus
 * `routingValue`, the value the matching rule tested (absent for the default
 * branch or when there was none). `valueOf(blockId, variable)` gives an
 * earlier answer. Returns {} for a block without a default branch when no
 * rule holds.
 */
function selectBranch({ branches, valueOf }) {
  const list = branches || [];
  let tested;
  const matched = list.find((branch) => {
    if (branch?.isDefault || !branch?.rule) return false;
    const { source, variable } = branch.rule;
    tested = valueOf ? valueOf(source, variable) : undefined;
    return evaluateRule(branch.rule, tested);
  });
  if (matched) {
    const chosen = { branchName: matched.name, branchLabel: matched.label };
    if (!isMissing(tested)) chosen.routingValue = tested;
    return chosen;
  }
  const fallback = list.find((branch) => branch?.isDefault);
  return fallback
    ? { branchName: fallback.name, branchLabel: fallback.label }
    : {};
}

/**
 * The flow of the branch a participant follows, found by the branch name
 * selectBranch gave (and the path's "routing" entry keeps), or undefined.
 */
function branchFlow(branches, { branchName } = {}) {
  return (branches || []).find((branch) => branch?.name === branchName)?.flow;
}

/** Block id → the variables rules of the flow test in that block's answers. */
function routingVariables(flow) {
  const variables = new Map();
  walkFlow(flow, (stage) => {
    if (stage?.type !== LEGACY_TYPES.rule) return;
    (stage.branches || []).forEach((branch) => {
      const { source, variable } = branch?.rule || {};
      if (branch?.isDefault || !source || isMissing(variable)) return;
      if (!variables.has(source)) variables.set(source, new Set());
      variables.get(source).add(variable);
    });
  });
  return variables;
}

/**
 * The values of a finished block's summary (`aggregated`) that rules of the
 * flow test, to keep on its path step as `routingValues`; null when no rule
 * tests this block or the summary has none of them.
 */
function routingValuesFor({ flow, blockId, aggregated }) {
  const wanted = routingVariables(flow).get(blockId);
  if (!wanted || !aggregated || typeof aggregated !== "object") return null;
  const values = {};
  wanted.forEach((variable) => {
    if (Object.prototype.hasOwnProperty.call(aggregated, variable)) {
      values[variable] = aggregated[variable];
    }
  });
  return Object.keys(values).length ? values : null;
}

/**
 * An earlier answer from the path: `variable` of the latest step of block
 * `blockId` that kept routing values, or undefined.
 */
function pathValue(path, blockId, variable) {
  const steps = Array.isArray(path) ? path : [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const values = steps[i]?.id === blockId ? steps[i]?.routingValues : null;
    if (values && Object.prototype.hasOwnProperty.call(values, variable)) {
      return values[variable];
    }
  }
  return undefined;
}

/** A tested value as text to show: a list is joined with commas. */
function valueText(value) {
  if (Array.isArray(value)) return value.map(valueText).join(", ");
  if (value === undefined || value === null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

module.exports = {
  valueText,
  surveySlug,
  isMissing,
  evaluateRule,
  selectBranch,
  branchFlow,
  routingVariables,
  routingValuesFor,
  pathValue,
};
