// How the rule panel edits a conditional branching rule with types: every
// rule it saves gets a `valueType` (see VALUE_TYPES), its operator one that
// suits the type and its value one of that type (a number for "number", true
// or false for "yes/no", the option's place on the scale for "scale", with
// its text in `valueLabel`).
//
// Rules saved before types have no valueType: the panel shows them with the
// type their variable has (or one guessed from the rule) and writes the type
// only when the branch is edited, so a rule nobody touches compares as it
// always did. Plain CommonJS for node:test.

const {
  VALUE_TYPES,
  DOCUMENTED_TYPES,
  VALUELESS_OPERATORS,
  ORDER_OPERATORS,
} = require("./studyGraph/constants");
const { operatorsFor } = require("./studyGraph/rules");
const { asYesNo } = require("./studyRules");

// A number, or a text that is one
const isNumberLike = (value) =>
  (typeof value === "number" && Number.isFinite(value)) ||
  (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)));

const isEmpty = (value) => value === undefined || value === null || value === "";

/** A rule without empty fields (they would be stored as such). */
function cleanRule(rule) {
  const out = {};
  Object.entries(rule || {}).forEach(([key, value]) => {
    if (!isEmpty(value)) out[key] = value;
  });
  return out;
}

const itemsOf = (value) => (Array.isArray(value) ? value : [value]);

/**
 * The type to show a rule without one as: an ordering comparison means
 * numbers, a list text, true/false yes/no, a value that looks like a number
 * a number, any other value text; numbers when the rule has no value yet.
 */
function inferValueType(rule) {
  const { operator, value } = rule || {};
  if (ORDER_OPERATORS.includes(operator)) return "number";
  if (operator === "oneOf") return "text";
  const items = itemsOf(value).filter((item) => !isEmpty(item));
  if (!items.length) return "number";
  if (items.every((item) => typeof item === "boolean")) return "yesno";
  if (items.every(isNumberLike)) return "number";
  return "text";
}

/**
 * The type a rule on a variable is compared as: the variable's, when the
 * task fixes it; else the rule's own, the variable's default, or a guess.
 */
function ruleTypeFor(rule, known) {
  const own = VALUE_TYPES.includes(rule?.valueType) ? rule.valueType : null;
  if (known?.valueType && !known.typeChangeable) return known.valueType;
  return own || known?.valueType || inferValueType(rule);
}

/**
 * The types a researcher may choose for a variable: text or number for an
 * answer typed in, the documented types for a variable whose type nobody
 * gave (or one typed in by hand); none when the task fixes it.
 */
function typeChoices(known) {
  if (known?.typeChangeable) return ["text", "number"];
  if (known?.valueType) return [];
  return DOCUMENTED_TYPES;
}

// The place of a scale answer from a number or an answer's text; undefined
// when it is neither
function scaleValue(value, known) {
  if (typeof value === "number") return Number.isInteger(value) ? value : undefined;
  if (typeof value !== "string" || value.trim() === "") return undefined;
  if (/^\d+$/.test(value.trim())) return Number(value);
  const text = value.trim().toLowerCase();
  const answer = (known?.answers || []).find(
    (option) => String(option.text).trim().toLowerCase() === text
  );
  return answer ? answer.position : undefined;
}

/** One value as `valueType` wants it; undefined when it is not one. */
function valueAs(valueType, value, known) {
  if (isEmpty(value)) return undefined;
  switch (valueType) {
    case "number":
      return isNumberLike(value) ? Number(value) : undefined;
    case "yesno": {
      const yes = asYesNo(value);
      return yes === null ? undefined : yes;
    }
    case "scale":
      return scaleValue(value, known);
    default:
      return ["string", "number", "boolean"].includes(typeof value)
        ? String(value)
        : undefined;
  }
}

// The text of each scale position in the value, as the rule shows it
function scaleLabels(value, known) {
  const textOf = (position) =>
    (known?.answers || []).find((option) => option.position === position)?.text;
  if (Array.isArray(value)) {
    const texts = value.map(textOf);
    return texts.every(Boolean) ? texts : undefined;
  }
  return textOf(value);
}

/**
 * The rule with fields that suit its type: `valueLabel` for a scale (from
 * the positions), `format` only where it says how answers are saved.
 */
function finishRule(rule, known) {
  const out = { ...rule };
  out.valueLabel =
    out.valueType === "scale" && !isEmpty(out.value)
      ? scaleLabels(out.value, known)
      : undefined;
  if (!["choice", "yesno"].includes(out.valueType)) out.format = undefined;
  if (VALUELESS_OPERATORS.includes(out.operator)) out.value = undefined;
  return cleanRule(out);
}

/**
 * The rule compared as `valueType`: its operator kept when it suits the
 * type (else the type's first), its value kept when it is of the type
 * (converted: "10" becomes 10, "Agree" the place of Agree on the scale),
 * else none. A yes/no rule asks "is yes" until told otherwise.
 */
function retypeRule(rule, valueType, known) {
  const operators = operatorsFor(valueType);
  const operator = operators.includes(rule?.operator) ? rule.operator : operators[0];
  let value;
  if (!VALUELESS_OPERATORS.includes(operator)) {
    const items = itemsOf(rule?.value).map((item) => valueAs(valueType, item, known));
    if (items.length && items.every((item) => item !== undefined)) {
      value = operator === "oneOf" ? items : items[0];
    }
    if (value === undefined && valueType === "yesno") value = true;
  }
  return finishRule({ ...rule, valueType, operator, value }, known);
}

/**
 * The rule as the panel shows and edits it: typed (see ruleTypeFor). A
 * rule with no variable yet is left as it is.
 */
function typedRule(rule, known) {
  if (!rule?.variable) return rule || {};
  const valueType = ruleTypeFor(rule, known);
  if (rule.valueType === valueType) return rule;
  return retypeRule(rule, valueType, known);
}

/** The rule after a change to some of its fields, typed and tidy. */
function editRule(rule, patch, known) {
  return finishRule(typedRule({ ...typedRule(rule, known), ...patch }, known), known);
}

/**
 * A rule on another variable of the same block: its operator kept if it
 * fits. A survey checkbox option is only ever "is (not) selected".
 */
function ruleForVariable(rule, variable, known) {
  const base = { source: rule?.source, variable, operator: rule?.operator };
  if (known?.format) base.format = known.format;
  if (known?.format === "checkbox") base.operator = "equals";
  return retypeRule(base, ruleTypeFor({ variable }, known), known);
}

/** The rule with another comparison: a list for "one of", else one value. */
function ruleWithOperator(rule, operator, known) {
  let value;
  if (operator === "oneOf") {
    value = isEmpty(rule.value) ? undefined : itemsOf(rule.value);
  } else if (!VALUELESS_OPERATORS.includes(operator)) {
    value = Array.isArray(rule.value) ? rule.value[0] : rule.value;
  }
  return editRule(rule, { operator, value }, known);
}

/** What kind of value a task reported: number, yesno, text, list or other. */
function reportedType(value) {
  if (typeof value === "number" && Number.isFinite(value)) return "number";
  if (typeof value === "boolean") return "yesno";
  if (typeof value === "string") return "text";
  if (Array.isArray(value)) return "list";
  return "other";
}

/**
 * The values a task's preview run reported (its summary, `aggregated`), each
 * with its kind as it arrived: [{ variable, value, type }].
 */
function describeReportedValues(aggregated) {
  if (!aggregated || typeof aggregated !== "object" || Array.isArray(aggregated)) {
    return [];
  }
  return Object.entries(aggregated).map(([variable, value]) => ({
    variable,
    value,
    type: reportedType(value),
  }));
}

/**
 * The type to compare a rule as, when the value a task reported says its
 * own type is wrong: a number tested as text (when the rule's value is a
 * number too, or not given yet), text that is no number tested as a number,
 * true/false tested as a number or text, text that is no yes or no tested
 * as yes/no. null when the type fits.
 */
function suggestedType(rule, value) {
  const valueType = rule?.valueType;
  if (isEmpty(value) || Array.isArray(value)) return null;
  if (typeof value === "boolean") {
    return ["number", "text"].includes(valueType) ? "yesno" : null;
  }
  if (valueType === "text" && isNumberLike(value) && rule.operator !== "oneOf") {
    return isEmpty(rule.value) || isNumberLike(rule.value) ? "number" : null;
  }
  if (valueType === "number" && !isNumberLike(value)) return "text";
  if (valueType === "yesno" && asYesNo(value) === null) return "text";
  return null;
}

/**
 * A rule on a value a preview reported, typed as it came: true/false as
 * yes/no, a number (or text that is one: lab.js reports numbers as text) as
 * a number, other text as text. The value itself is left to choose.
 */
function ruleForReported(source, { variable, value, type }) {
  let valueType = "text";
  if (type === "yesno") valueType = "yesno";
  else if (type === "number" || isNumberLike(value)) valueType = "number";
  return retypeRule({ source, variable }, valueType, null);
}

module.exports = {
  describeReportedValues,
  ruleForReported,
  suggestedType,
  cleanRule,
  inferValueType,
  ruleTypeFor,
  typeChoices,
  valueAs,
  retypeRule,
  typedRule,
  editRule,
  ruleForVariable,
  ruleWithOperator,
};
