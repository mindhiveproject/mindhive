// What a conditional branching rule can test in a task block: the variables
// its run saves in its summary (`aggregated`), for the rule editor to offer.
//
//   { variable, label, kind, options?, format?, stable }
//
// kind: "choice" (one of `options`), "checkbox" (true when selected),
// "number", "text", or "declared" (named by the task, nothing else known).
// `stable` is false when the variable's name comes from the question's place
// in the survey (it changes if the question moves); give the question a
// variable name in the survey to keep it.
//
// Variables come from the MindHive survey builder's pages (the `pages`
// parameter, written as in templates/survey-builder-1/script.txt) and from
// the variables a task declares in its settings (aggregateVariables).
// Plain CommonJS for node:test.

const { surveySlug } = require("./studyRules");
const { assetParameterDefinitions } = require("./runtime/runtimeAsset");

function parseJson(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

// The survey's pages: the task's own value of `pages`, else the template's
function surveyPages(task) {
  const own = (task?.parameters || []).find((p) => p?.name === "pages");
  const fromAsset = assetParameterDefinitions(task).find(
    (p) => p?.name === "pages"
  );
  const pages = parseJson(own?.value, null);
  if (Array.isArray(pages) && pages.length) return pages;
  const defaults = parseJson(fromAsset?.value, []);
  return Array.isArray(defaults) ? defaults : [];
}

const filled = (list) =>
  (Array.isArray(list) ? list : []).filter(
    (item) => typeof item === "string" && item.trim() !== ""
  );

function surveyVariables(task) {
  const variables = [];
  surveyPages(task).forEach((page, pageIndex) => {
    (page?.page || []).forEach((question) => {
      const header = question?.header || question?.question || "";
      const stable = !!question?.name;
      const slug =
        question?.name ||
        `${pageIndex + 1}-${question?.id}-${surveySlug(question?.header || "")}`;
      const label = header || slug;
      switch (question?.type) {
        case "select":
          variables.push({
            variable: slug,
            label,
            kind: "choice",
            options: filled(question.options),
            format: "surveyOption",
            stable,
          });
          break;
        case "checkbox":
          filled(question.options).forEach((option, index) =>
            variables.push({
              variable: `${slug}-${index + 1}-${surveySlug(option)}`,
              label: `${label}: ${option}`,
              kind: "checkbox",
              stable,
            })
          );
          break;
        case "likert":
          filled(question.items).forEach((item, index) =>
            variables.push({
              variable: `${slug}-${index + 1}-${surveySlug(item)}`,
              label: `${label}: ${item}`,
              kind: "choice",
              options: filled(question.options),
              format: "surveyOption",
              stable,
            })
          );
          break;
        case "vas":
          variables.push({ variable: slug, label, kind: "number", stable });
          break;
        case "freeinput":
          variables.push({ variable: slug, label, kind: "text", stable });
          break;
        default:
          // text and block items ask nothing
          break;
      }
    });
  });
  return variables;
}

// Names a task declares for its summary: a JSON list of names, or of
// { varName, varDesc } (both formats are in use)
function declaredVariables(task) {
  const lists = [task?.settings?.aggregateVariables, task?.aggregateVariables];
  const seen = new Set();
  const variables = [];
  lists.forEach((raw) => {
    const list = parseJson(raw, []);
    (Array.isArray(list) ? list : []).forEach((entry) => {
      const name = typeof entry === "string" ? entry : entry?.varName;
      if (typeof name !== "string" || !name.trim() || seen.has(name)) return;
      seen.add(name);
      variables.push({
        variable: name,
        label: entry?.varDesc ? `${name}: ${entry.varDesc}` : name,
        kind: "declared",
        stable: true,
      });
    });
  });
  return variables;
}

/** The variables a rule can test in `task`'s answers; [] when none are known. */
function taskRuleVariables(task) {
  if (!task || task.isExternal) return [];
  const survey = surveyVariables(task);
  const names = new Set(survey.map((v) => v.variable));
  return survey.concat(
    declaredVariables(task).filter((v) => !names.has(v.variable))
  );
}

/**
 * Operators that suit a variable kind (all of them for a variable typed in
 * by hand). A checkbox is tested with equals true / false.
 */
function operatorsFor(kind) {
  switch (kind) {
    case "choice":
      return ["equals", "notEquals", "oneOf", "answered", "notAnswered"];
    case "checkbox":
      return ["equals"];
    case "number":
      return [
        "equals",
        "notEquals",
        "greaterThan",
        "greaterOrEqual",
        "lessThan",
        "lessOrEqual",
        "answered",
        "notAnswered",
      ];
    case "text":
      return ["equals", "notEquals", "oneOf", "answered", "notAnswered"];
    default:
      return [
        "equals",
        "notEquals",
        "oneOf",
        "greaterThan",
        "greaterOrEqual",
        "lessThan",
        "lessOrEqual",
        "answered",
        "notAnswered",
      ];
  }
}

module.exports = { taskRuleVariables, operatorsFor };
