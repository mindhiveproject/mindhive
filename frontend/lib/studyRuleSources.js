// What a conditional branching rule can test in a task block: the variables
// its run saves in its summary (`aggregated`), for the rule editor to offer.
//
//   { variable, label, description, valueType, question?, options?, answers?,
//     format?, typeChangeable?, stable }
//
// valueType: how a rule compares it (see VALUE_TYPES in studyGraph/constants):
// "choice" (one of `options`), "scale" (a Likert item), "yesno" (a checkbox
// option: true when selected), "number", "text"; null when nothing says (a
// documented variable without a type: the researcher chooses).
// `typeChangeable`: the researcher may compare it another way (a free text
// answer can hold a number, e.g. an age).
// `question` is the survey question type it comes from, if any.
// `label` is what the variable list shows (the question, or the variable's
// name); `description` says more where the task has it (the question's text,
// or the description in the task's documentation, in the researcher's
// language when there is one), "" otherwise; it may hold HTML.
// `answers` lists, for a choice, what the survey saves when each option is
// chosen ({ text, position, answer }), so the rule panel's tester can give a
// rule the same value a run would.
// `stable` is false when the variable's name comes from the question's place
// in the survey (it changes if the question moves); give the question a
// variable name in the survey to keep it.
//
// Variables come from the MindHive survey builder's pages (the `pages`
// parameter, written as in templates/survey-builder-1/script.txt) and from
// the variables a task documents (aggregateVariables: in its language copies,
// i18nContent[locale].settings, where the admin documentation page writes
// them, and in its own settings).
// The survey numbers options and Likert items by their place in the whole
// list, empty entries included, so positions here are counted the same way.
// Plain CommonJS for node:test.

const { surveySlug, plainVariableName } = require("./studyRules");
const { DOCUMENTED_TYPES } = require("./studyGraph/constants");
const { operatorsFor } = require("./studyGraph/rules");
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

const isFilled = (item) => typeof item === "string" && item.trim() !== "";
const filled = (list) => (Array.isArray(list) ? list : []).filter(isFilled);

// The entries of a list with their place in the whole list (1-based), empty
// entries skipped: the survey numbers them before skipping nothing
const numbered = (list) =>
  (Array.isArray(list) ? list : [])
    .map((text, index) => ({ text, position: index + 1 }))
    .filter(({ text }) => isFilled(text));

// More about a question than its header: its question or text field, when
// it says something else
function questionDescription(question, label) {
  const more = [question?.question, question?.text].find(
    (text) => isFilled(text) && text.trim() !== String(label).trim()
  );
  return more ? more.trim() : "";
}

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
      const description = questionDescription(question, label);
      switch (question?.type) {
        case "select":
          variables.push({
            variable: slug,
            label,
            description,
            valueType: "choice",
            question: "select",
            options: filled(question.options),
            // saved as "<page>-<question id>-<option number>-<option slug>"
            answers: numbered(question.options).map(({ text, position }) => ({
              text,
              position,
              answer: `${pageIndex + 1}-${question?.id}-${position}-${surveySlug(text)}`,
            })),
            format: "surveyOption",
            stable,
          });
          break;
        case "checkbox":
          numbered(question.options).forEach(({ text, position }) =>
            variables.push({
              variable: `${slug}-${position}-${surveySlug(text)}`,
              label: `${label}: ${text}`,
              description,
              valueType: "yesno",
              question: "checkbox",
              format: "checkbox",
              stable,
            })
          );
          break;
        case "likert":
          numbered(question.items).forEach(({ text, position }) =>
            variables.push({
              variable: `${slug}-${position}-${surveySlug(text)}`,
              label: `${label}: ${text}`,
              description,
              valueType: "scale",
              question: "likert",
              options: filled(question.options),
              // saved as "<option number>-<option slug>"; rules compare the
              // number, so "at least Agree" works
              answers: numbered(question.options).map((option) => ({
                text: option.text,
                position: option.position,
                answer: `${option.position}-${surveySlug(option.text)}`,
              })),
              stable,
            })
          );
          break;
        case "vas":
          variables.push({
            variable: slug,
            label,
            description,
            valueType: "number",
            question: "vas",
            stable,
          });
          break;
        case "freeinput":
          variables.push({
            variable: slug,
            label,
            description,
            valueType: "text",
            question: "freeinput",
            typeChangeable: true,
            stable,
          });
          break;
        default:
          // text and block items ask nothing
          break;
      }
    });
  });
  return variables;
}

// The task's documented variables: a JSON list of names, or of
// { varName, varDesc } (both formats are in use)
/**
 * A documented variable type ("number", "text" or "yesno") from what a task
 * author or the documentation sheet wrote; null for anything else.
 */
function documentedVarType(raw) {
  const text = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  const aliases = {
    number: "number",
    numeric: "number",
    text: "text",
    string: "text",
    yesno: "yesno",
    "yes/no": "yesno",
    "yes-no": "yesno",
    boolean: "yesno",
  };
  const type = aliases[text];
  return DOCUMENTED_TYPES.includes(type) ? type : null;
}

function documentedEntries(raw) {
  const list = parseJson(raw, []);
  return (Array.isArray(list) ? list : [])
    .map((entry) =>
      typeof entry === "string"
        ? { name: plainVariableName(entry), description: "", type: null }
        : {
            // the name as the task saves it: documentation may format it
            name: plainVariableName(entry?.varName),
            description: entry?.varDesc || "",
            type: documentedVarType(entry?.varType),
          }
    )
    .filter(({ name }) => isFilled(name));
}

// The task's documented variable lists, most fitting first: the copy in the
// researcher's language, the English copy (the admin documentation page
// writes only these), then the task's own settings and its older top-level
// list.
function documentedLists(task, locale) {
  const i18n = parseJson(task?.i18nContent, {});
  const copy = (language) =>
    language ? parseJson(i18n?.[language]?.settings, {})?.aggregateVariables : undefined;
  return [
    copy(locale),
    locale === "en-us" ? undefined : copy("en-us"),
    task?.settings?.aggregateVariables,
    task?.aggregateVariables,
  ].map(documentedEntries);
}

// Names a task declares for its summary, each with the first description
// and the first type found for it in that order
function declaredVariables(task, locale) {
  const byName = new Map();
  documentedLists(task, locale).forEach((entries) =>
    entries.forEach(({ name, description, type }) => {
      const known = byName.get(name) || { description: "", type: null };
      byName.set(name, {
        description: known.description || (isFilled(description) ? description.trim() : ""),
        type: known.type || type,
      });
    })
  );
  return [...byName].map(([name, { description, type }]) => ({
    variable: name,
    label: name,
    description,
    valueType: type,
    stable: true,
  }));
}

/**
 * Documented variable name → its type ("number", "text", "yesno"), from
 * whichever copy of the documentation gives one (see documentedLists).
 */
function documentedTypes(task, locale) {
  const types = new Map();
  declaredVariables(task, locale).forEach(({ variable, valueType }) => {
    if (valueType) types.set(variable, valueType);
  });
  return types;
}

/**
 * The variables a rule can test in `task`'s answers; [] when none are known.
 * `locale` picks the language of the descriptions (the base ones otherwise).
 */
function taskRuleVariables(task, { locale } = {}) {
  if (!task || task.isExternal) return [];
  const survey = surveyVariables(task);
  const names = new Set(survey.map((v) => v.variable));
  return survey.concat(
    declaredVariables(task, locale).filter((v) => !names.has(v.variable))
  );
}

module.exports = {
  taskRuleVariables,
  operatorsFor,
  documentedVarType,
  documentedTypes,
};
