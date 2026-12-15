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

const NUMERIC_OPERATORS = {
  greaterThan: (a, b) => a > b,
  greaterOrEqual: (a, b) => a >= b,
  lessThan: (a, b) => a < b,
  lessOrEqual: (a, b) => a <= b,
};

/**
 * Whether a rule holds for a value, and why: { holds, comparedAs, reason }.
 * The participant's run and the rule panel's tester both use it, so the
 * tester shows exactly what a run would do.
 *
 * A missing value (the block did not run, or did not save the variable) only
 * satisfies "notAnswered". For a multiple choice answer (an array) "equals"
 * means one of the choices is the value, "oneOf" that a choice is in the
 * list, "notEquals" that none is the value.
 *
 * comparedAs: "choice" (a survey option, by its text), "number" (an ordering
 *   operator), "guess" (text, or numbers when both sides look like numbers)
 * reason: "matches", "noMatch", "missing" (no answer), "notANumber" (the
 *   answer is not a number), "ruleNotANumber" (the rule's value is not),
 *   "unknownOperator"
 */
function explainRule(rule, value) {
  const operator = rule?.operator;
  const ruleValue = rule?.value;
  let comparedAs = "guess";
  if (rule?.format === "surveyOption") comparedAs = "choice";
  if (NUMERIC_OPERATORS[operator]) comparedAs = "number";
  const result = (holds, reason) => ({ holds, comparedAs, reason });
  const outcome = (holds) => result(holds, holds ? "matches" : "noMatch");

  if (operator === "answered") {
    return isMissing(value) ? result(false, "missing") : outcome(true);
  }
  if (operator === "notAnswered") return outcome(isMissing(value));
  if (isMissing(value)) return result(false, "missing");

  if (NUMERIC_OPERATORS[operator]) {
    const answer = Array.isArray(value) ? NaN : asNumber(value);
    const limit = asNumber(ruleValue);
    if (!Number.isFinite(answer)) return result(false, "notANumber");
    if (!Number.isFinite(limit)) return result(false, "ruleNotANumber");
    return outcome(NUMERIC_OPERATORS[operator](answer, limit));
  }

  const same =
    rule?.format === "surveyOption"
      ? (answer, item) => isSurveyOption(answer, item) || sameValue(answer, item)
      : sameValue;
  switch (operator) {
    case "equals":
      return outcome(answersOf(value).some((answer) => same(answer, ruleValue)));
    case "notEquals":
      return outcome(!answersOf(value).some((answer) => same(answer, ruleValue)));
    case "oneOf": {
      const list = Array.isArray(ruleValue) ? ruleValue : [ruleValue];
      return outcome(
        answersOf(value).some((answer) => list.some((item) => same(answer, item)))
      );
    }
    default:
      return result(false, "unknownOperator");
  }
}

/** Whether a rule holds for a value (see explainRule). */
function evaluateRule(rule, value) {
  return explainRule(rule, value).holds;
}

/**
 * Every branch of a rule block checked against the answers, in order:
 * { chosen, branches }. `chosen` is the branch a participant follows
 * ({ branchName, branchLabel, routingValue? }, {} for a block without a
 * default branch when no rule holds). `branches` lists each branch with
 * { branchName, branchLabel, isDefault, tested, explanation }: `tested` is
 * the value its rule read, `explanation` what explainRule said (none for the
 * default branch, or a branch without a rule). Branches after the chosen one
 * are explained too, for the rule panel's tester.
 */
function explainBranches({ branches, valueOf }) {
  let chosen = null;
  const explained = (branches || []).map((branch) => {
    const entry = {
      branchName: branch?.name,
      branchLabel: branch?.label,
      isDefault: !!branch?.isDefault,
    };
    if (branch?.isDefault || !branch?.rule) return entry;
    const { source, variable } = branch.rule;
    const tested = valueOf ? valueOf(source, variable) : undefined;
    const explanation = explainRule(branch.rule, tested);
    if (!chosen && explanation.holds) {
      chosen = { branchName: branch.name, branchLabel: branch.label };
      if (!isMissing(tested)) chosen.routingValue = tested;
    }
    return { ...entry, tested, explanation };
  });
  if (!chosen) {
    const fallback = (branches || []).find((branch) => branch?.isDefault);
    chosen = fallback
      ? { branchName: fallback.name, branchLabel: fallback.label }
      : {};
  }
  return { chosen, branches: explained };
}

/**
 * The branch a participant follows: { branchName, branchLabel } plus
 * `routingValue`, the value the matching rule tested (absent for the default
 * branch or when there was none). `valueOf(blockId, variable)` gives an
 * earlier answer. Returns {} for a block without a default branch when no
 * rule holds.
 */
function selectBranch({ branches, valueOf }) {
  return explainBranches({ branches, valueOf }).chosen;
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
  explainRule,
  evaluateRule,
  explainBranches,
  selectBranch,
  branchFlow,
  routingVariables,
  routingValuesFor,
  pathValue,
};
