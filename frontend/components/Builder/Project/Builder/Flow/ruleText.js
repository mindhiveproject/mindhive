// A conditional branching rule as short text for the canvas and the rule
// panel: "games = Yes", "score ≥ 10", "kinds-2-video-games is selected".

// Symbols need no translation; the words do (see operatorLabel)
const SYMBOLS = {
  equals: "=",
  notEquals: "≠",
  greaterThan: ">",
  greaterOrEqual: "≥",
  lessThan: "<",
  lessOrEqual: "≤",
};

/** The operator's name in the rule panel's operator list. */
export function operatorLabel(t, operator) {
  const labels = {
    equals: t("ruleBlock.operator.equals", {}, { default: "is" }),
    notEquals: t("ruleBlock.operator.notEquals", {}, { default: "is not" }),
    oneOf: t("ruleBlock.operator.oneOf", {}, { default: "is one of" }),
    greaterThan: t("ruleBlock.operator.greaterThan", {}, {
      default: "is greater than",
    }),
    greaterOrEqual: t("ruleBlock.operator.greaterOrEqual", {}, {
      default: "is at least",
    }),
    lessThan: t("ruleBlock.operator.lessThan", {}, { default: "is less than" }),
    lessOrEqual: t("ruleBlock.operator.lessOrEqual", {}, {
      default: "is at most",
    }),
    answered: t("ruleBlock.operator.answered", {}, { default: "was answered" }),
    notAnswered: t("ruleBlock.operator.notAnswered", {}, {
      default: "was not answered",
    }),
  };
  return labels[operator] || operator || "";
}

const valueText = (value) =>
  Array.isArray(value) ? value.join(", ") : String(value ?? "");

/** "games = Yes"; an empty string for a rule not set up yet. */
export function ruleSummary(t, rule) {
  if (!rule?.variable || !rule?.operator) return "";
  const { variable, operator, value } = rule;
  if (operator === "answered" || operator === "notAnswered") {
    return `${variable} ${operatorLabel(t, operator)}`;
  }
  if (value === true || value === false) {
    return `${variable} ${
      value
        ? t("ruleBlock.selected", {}, { default: "is selected" })
        : t("ruleBlock.notSelected", {}, { default: "is not selected" })
    }`;
  }
  if (operator === "oneOf") {
    return `${variable} ${operatorLabel(t, operator)} ${valueText(value)}`;
  }
  return `${variable} ${SYMBOLS[operator] || operatorLabel(t, operator)} ${valueText(value)}`;
}

/** "Gamers · games = Yes", or "Everyone else · otherwise" for the default. */
export function branchText(t, branch) {
  if (!branch) return null;
  const label = branch.label || "";
  const rule = branch.isDefault
    ? t("ruleBlock.otherwiseShort", {}, { default: "otherwise" })
    : ruleSummary(t, branch.rule) ||
      t("ruleBlock.noRuleShort", {}, { default: "no rule yet" });
  return label ? `${label} · ${rule}` : rule;
}
