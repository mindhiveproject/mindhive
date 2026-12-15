import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { useQuery } from "@apollo/client";
import ReactHtmlParser from "react-html-parser";
import useTranslation from "next-translate/useTranslation";
import uniqid from "uniqid";

import Button from "../../../../DesignSystem/Button";
import IconButton from "../../../../DesignSystem/IconButton";
import InfoPopover from "../../../../DesignSystem/InfoPopover";
import { RULE_SOURCE_TASK } from "../../../../Queries/Task";
import { DEFAULT_BRANCH, VALUELESS_OPERATORS } from "../../../../../lib/studyGraph";
import {
  taskRuleVariables,
  operatorsFor,
} from "../../../../../lib/studyRuleSources";
import {
  describeReportedValues,
  editRule,
  retypeRule,
  ruleForReported,
  suggestedType,
  ruleForVariable,
  ruleWithOperator,
  typeChoices,
  typedRule,
} from "../../../../../lib/studyRuleEditing";
import {
  explainBranches,
  plainVariableName,
  valueText,
} from "../../../../../lib/studyRules";
import { operatorLabel } from "../Flow/ruleText";

const ADD_ICON = {
  display: "block",
  width: 18,
  height: 18,
  backgroundColor: "currentColor",
  WebkitMaskImage: "url(/assets/icons/builder/medium-add.svg)",
  WebkitMaskSize: "contain",
  WebkitMaskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskImage: "url(/assets/icons/builder/medium-add.svg)",
  maskSize: "contain",
  maskRepeat: "no-repeat",
  maskPosition: "center",
};

const DANGER_TONAL = {
  background: "var(--MH-Theme-Danger-Light, #f9dedc)",
  color: "var(--MH-Theme-Danger-Dark, #8f1f14)",
};

// The select value for "type in a variable name"
const CUSTOM_VARIABLE = "__custom__";

// The branches with exactly one default branch, last. A variable name saved
// with the documentation's formatting ("<strong> score </strong>") becomes
// the plain name the task saves, and is saved so on Update.
function withDefaultLast(branches, defaultLabel) {
  const list = (branches || []).map((branch) =>
    branch.rule?.variable
      ? {
          ...branch,
          rule: { ...branch.rule, variable: plainVariableName(branch.rule.variable) },
        }
      : { ...branch }
  );
  const ruled = list.filter((branch) => !branch.isDefault);
  const fallback = list.find((branch) => branch.isDefault) || {
    name: DEFAULT_BRANCH,
    label: defaultLabel,
    isDefault: true,
  };
  return [...ruled, fallback];
}

function problemMessage(t, problem) {
  const messages = {
    noBranches: t("ruleBlock.problem.noBranches", {}, {
      default: "Add a branch with a rule: everyone follows the default branch now.",
    }),
    noDefault: t("ruleBlock.problem.noDefault", {}, {
      default: "The default branch is missing.",
    }),
    noRule: t("ruleBlock.problem.noRule", {}, {
      default: "Choose the block and the answer this branch tests.",
    }),
    missingSource: t("ruleBlock.problem.missingSource", {}, {
      default: "Choose a task block that runs before this one.",
    }),
    notUpstream: t("ruleBlock.problem.notUpstream", {}, {
      default:
        "The chosen block no longer runs before this one. Choose another block.",
    }),
    noVariable: t("ruleBlock.problem.noVariable", {}, {
      default: "Choose the answer to test.",
    }),
    noOperator: t("ruleBlock.problem.noOperator", {}, {
      default: "Choose how to compare the answer.",
    }),
    noValue: t("ruleBlock.problem.noValue", {}, {
      default: "Enter the value to compare the answer with.",
    }),
    valueNotNumber: t("ruleBlock.problem.valueNotNumber", {}, {
      default: "Enter a number.",
    }),
    operatorNotForType: t("ruleBlock.problem.operatorNotForType", {}, {
      default: "Choose a comparison that suits this kind of answer.",
    }),
  };
  return messages[problem] || problem;
}

const splitValues = (text) =>
  text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * "is one of": a list typed as text separated by commas. The text is kept as
 * typed (so "yes," keeps its comma until the next value is typed) and the
 * rule gets the list.
 */
function OneOfInput({ label, placeholder, value, onChange }) {
  let list = [];
  if (Array.isArray(value)) list = value.map(String);
  else if (value != null && value !== "") list = [String(value)];
  const listKey = list.join("\n");
  const [text, setText] = useState(list.join(", "));
  // follow a change made elsewhere (another variable, a co-editor)
  useEffect(() => {
    if (splitValues(text).join("\n") !== listKey) setText(list.join(", "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey]);
  return (
    <input
      type="text"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={({ target }) => {
        setText(target.value);
        onChange(splitValues(target.value));
      }}
    />
  );
}

/** What a type is called in "Compare as". */
function typeLabel(t, valueType) {
  const labels = {
    number: t("ruleBlock.type.number", {}, { default: "a number" }),
    text: t("ruleBlock.type.text", {}, { default: "text" }),
    yesno: t("ruleBlock.type.yesno", {}, { default: "yes or no" }),
    choice: t("ruleBlock.type.choice", {}, { default: "an answer option" }),
    scale: t("ruleBlock.type.scale", {}, { default: "a place on the scale" }),
  };
  return labels[valueType] || valueType;
}

/** The words for true and false: "is selected" for a checkbox, else Yes/No. */
function yesNoLabels(t, format) {
  if (format === "checkbox") {
    return [
      t("ruleBlock.selected", {}, { default: "is selected" }),
      t("ruleBlock.notSelected", {}, { default: "is not selected" }),
    ];
  }
  return [
    t("ruleBlock.yes", {}, { default: "Yes" }),
    t("ruleBlock.no", {}, { default: "No" }),
  ];
}

/** Options to tick for "is one of": `items` of { key, text }. */
function ChoiceList({ label, items, chosen, onChange }) {
  return (
    <fieldset className="ruleChoices">
      <legend>{label}</legend>
      {items.map((item) => (
        <label key={item.key}>
          <input
            type="checkbox"
            checked={chosen.includes(item.key)}
            onChange={({ target }) =>
              onChange(
                target.checked
                  ? items
                      .map((other) => other.key)
                      .filter((key) => key === item.key || chosen.includes(key))
                  : chosen.filter((key) => key !== item.key)
              )
            }
          />
          {item.text}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * The value field of a rule, shaped by its type and operator: yes or no, an
 * option, a place on a scale (by its text), a number or text.
 */
function ValueInput({ t, rule, variable, onChange }) {
  const { operator, value, valueType } = rule;
  const label = t("ruleBlock.value", {}, { default: "Value" });
  if (!operator || VALUELESS_OPERATORS.includes(operator)) return null;
  const chooseText = t("ruleBlock.chooseValue", {}, { default: "Choose an answer" });

  if (valueType === "yesno") {
    const [yes, no] = yesNoLabels(t, rule.format);
    return (
      <select
        aria-label={label}
        value={value === false ? "false" : "true"}
        onChange={({ target }) => onChange(target.value === "true")}
      >
        <option value="true">{yes}</option>
        <option value="false">{no}</option>
      </select>
    );
  }

  if (valueType === "scale" && variable?.answers?.length) {
    const items = variable.answers.map((answer) => ({
      key: answer.position,
      text: answer.text,
    }));
    if (operator === "oneOf") {
      return (
        <ChoiceList
          label={label}
          items={items}
          chosen={Array.isArray(value) ? value : []}
          onChange={onChange}
        />
      );
    }
    return (
      <select
        aria-label={label}
        value={typeof value === "number" ? String(value) : ""}
        onChange={({ target }) => onChange(Number(target.value))}
      >
        <option value="" disabled>
          {chooseText}
        </option>
        {items.map((item) => (
          <option key={item.key} value={String(item.key)}>
            {item.text}
          </option>
        ))}
      </select>
    );
  }

  const options = valueType === "choice" ? variable?.options || [] : [];
  if (options.length && operator === "oneOf") {
    return (
      <ChoiceList
        label={label}
        items={options.map((option) => ({ key: option, text: option }))}
        chosen={Array.isArray(value) ? value : []}
        onChange={onChange}
      />
    );
  }
  if (options.length) {
    return (
      <select
        aria-label={label}
        value={typeof value === "string" ? value : ""}
        onChange={({ target }) => onChange(target.value)}
      >
        <option value="" disabled>
          {chooseText}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }
  if (operator === "oneOf") {
    return (
      <OneOfInput
        label={label}
        placeholder={t("ruleBlock.oneOfPlaceholder", {}, {
          default: "Values separated by commas",
        })}
        value={value}
        onChange={onChange}
      />
    );
  }
  if (valueType === "number" || valueType === "scale") {
    return (
      <input
        type="number"
        step="any"
        aria-label={label}
        value={typeof value === "number" ? String(value) : ""}
        onChange={({ target }) =>
          onChange(target.value === "" ? undefined : Number(target.value))
        }
      />
    );
  }
  return (
    <input
      type="text"
      aria-label={label}
      value={value === undefined || value === null ? "" : String(value)}
      onChange={({ target }) => onChange(target.value)}
    />
  );
}

/**
 * The task of a source block and the variables a rule can test in it, with
 * descriptions in the researcher's language. The query is cached, so the
 * branch editors and the tester share one request per block.
 */
function useRuleVariables(source) {
  const { locale } = useRouter();
  const { data, loading } = useQuery(RULE_SOURCE_TASK, {
    variables: { id: source?.componentID },
    skip: !source?.componentID,
  });
  const task = data?.task;
  const variables = useMemo(
    () => taskRuleVariables(task, { locale }),
    [task, locale]
  );
  return { task, variables, loading };
}

// HTML or text from the task's documentation, as block details show it
const looksLikeHtml = (text) => /<[a-z][\s\S]*>/i.test(text);

/** What the chosen variable means: short text inline, more in a popover. */
function VariableDescription({ t, description }) {
  if (!description) return null;
  if (!looksLikeHtml(description) && description.length <= 160) {
    return <p className="ruleDescription">{description}</p>;
  }
  return (
    <div className="ruleDescription">
      <InfoPopover
        content={<div>{ReactHtmlParser(description)}</div>}
        ariaLabel={t("ruleBlock.aboutAnswer", {}, { default: "About this answer" })}
        width={320}
      >
        {t("ruleBlock.aboutAnswer", {}, { default: "About this answer" })}
      </InfoPopover>
    </div>
  );
}

/** One branch with a rule: its label, the block, answer and comparison. */
function BranchEditor({
  t,
  branch,
  index,
  count,
  sources,
  problems,
  onChange,
  onMove,
  onRemove,
}) {
  const saved = branch.rule || {};
  const source = sources.find((s) => s.id === saved.source);
  const { task, variables, loading } = useRuleVariables(source);
  const listed = variables.find((v) => v.variable === saved.variable);
  const [typing, setTyping] = useState(false);
  // a variable typed in by hand: chosen so, not among the task's (once they
  // are known), or the task lists none
  const isCustom =
    !loading &&
    (typing || (!!saved.variable && !listed) || !variables.length);
  const known = isCustom ? null : listed;
  // the rule as it is compared: a rule saved before types gets its type
  // here, and keeps it once the branch is edited
  const rule = loading ? saved : typedRule(saved, known);
  const allowed = operatorsFor(rule.valueType);
  const choices = rule.variable ? typeChoices(known) : [];
  const isCheckbox = known?.format === "checkbox";

  const setRule = (patch) => onChange({ rule: editRule(rule, patch, known) });

  const chooseSource = (id) =>
    // another block: its answers are other variables
    onChange({ rule: { source: id } });

  const chooseVariable = (name) => {
    if (name === CUSTOM_VARIABLE) {
      setTyping(true);
      onChange({
        rule: rule.operator
          ? { source: rule.source, operator: rule.operator }
          : { source: rule.source },
      });
      return;
    }
    setTyping(false);
    const next = variables.find((v) => v.variable === name);
    onChange({ rule: ruleForVariable(rule, name, next) });
  };

  const chooseOperator = (operator) =>
    onChange({ rule: ruleWithOperator(rule, operator, known) });

  const chooseType = (valueType) =>
    onChange({ rule: retypeRule(rule, valueType, known) });

  return (
    <div className="ruleBranch">
      <div className="ruleBranchHeader">
        <input
          type="text"
          aria-label={t("ruleBlock.branchName", {}, { default: "Branch name" })}
          value={branch.label || ""}
          onChange={({ target }) => onChange({ label: target.value })}
        />
        <div className="ruleBranchActions">
          <IconButton
            variant="subtle"
            elevated={false}
            ariaLabel={t("ruleBlock.moveUp", {}, { default: "Check this branch earlier" })}
            title={t("ruleBlock.moveUp", {}, { default: "Check this branch earlier" })}
            disabled={index === 0}
            onClick={() => onMove(-1)}
            icon={<span aria-hidden>↑</span>}
          />
          <IconButton
            variant="subtle"
            elevated={false}
            ariaLabel={t("ruleBlock.moveDown", {}, { default: "Check this branch later" })}
            title={t("ruleBlock.moveDown", {}, { default: "Check this branch later" })}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
            icon={<span aria-hidden>↓</span>}
          />
          <Button variant="tonal" type="button" style={DANGER_TONAL} onClick={onRemove}>
            {t("ruleBlock.removeBranch", {}, { default: "Remove" })}
          </Button>
        </div>
      </div>

      <label className="ruleField">
        <span>{t("ruleBlock.ifBlock", {}, { default: "If the answer in" })}</span>
        <select
          value={source ? source.id : ""}
          onChange={({ target }) => chooseSource(target.value)}
        >
          <option value="" disabled>
            {t("ruleBlock.chooseBlock", {}, { default: "Choose a block" })}
          </option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.subtitle ? `${s.name} · ${s.subtitle}` : s.name}
            </option>
          ))}
        </select>
      </label>

      {source && task?.isExternal && (
        <p className="ruleHint">
          {t("ruleBlock.externalHint", {}, {
            default:
              "This block links to another website and saves no answers here: participants will follow the default branch.",
          })}
        </p>
      )}

      {source && !task?.isExternal && (
        <label className="ruleField">
          <span>{t("ruleBlock.answer", {}, { default: "Answer" })}</span>
          {variables.length > 0 && (
            <select
              value={isCustom ? CUSTOM_VARIABLE : rule.variable || ""}
              onChange={({ target }) => chooseVariable(target.value)}
            >
              <option value="" disabled>
                {t("ruleBlock.chooseAnswer", {}, { default: "Choose a question" })}
              </option>
              {variables.map((v) => (
                <option key={v.variable} value={v.variable}>
                  {v.label}
                </option>
              ))}
              <option value={CUSTOM_VARIABLE}>
                {t("ruleBlock.otherVariable", {}, {
                  default: "Another variable (type its name)",
                })}
              </option>
            </select>
          )}
          {isCustom && (
            <input
              type="text"
              aria-label={t("ruleBlock.variableName", {}, { default: "Variable name" })}
              placeholder={t("ruleBlock.variableName", {}, { default: "Variable name" })}
              value={rule.variable || ""}
              onChange={({ target }) =>
                setRule({ variable: target.value, format: undefined })
              }
            />
          )}
        </label>
      )}

      {known && <VariableDescription t={t} description={known.description} />}

      {source && !task?.isExternal && !loading && !variables.length && (
        <p className="ruleHint">
          {t("ruleBlock.noVariablesHint", {}, {
            default:
              "This task lists no answers to choose from. Enter the name of a variable it saves in its summary data.",
          })}
        </p>
      )}

      {known && !known.stable && (
        <p className="ruleHint">
          {t("ruleBlock.unstableHint", {}, {
            default:
              "Give this question a variable name in the survey, so the rule keeps working if the question moves.",
          })}
        </p>
      )}

      {source && !task?.isExternal && choices.length > 0 && (
        <label className="ruleField">
          <span>{t("ruleBlock.compareAs", {}, { default: "Compare as" })}</span>
          <select
            value={choices.includes(rule.valueType) ? rule.valueType : ""}
            onChange={({ target }) => chooseType(target.value)}
          >
            <option value="" disabled>
              {t("ruleBlock.chooseType", {}, { default: "Choose a type" })}
            </option>
            {choices.map((valueType) => (
              <option key={valueType} value={valueType}>
                {typeLabel(t, valueType)}
              </option>
            ))}
          </select>
        </label>
      )}

      {source && !task?.isExternal && rule.variable && !isCheckbox && (
        <label className="ruleField">
          <span>{t("ruleBlock.comparison", {}, { default: "Comparison" })}</span>
          <select
            value={rule.operator || ""}
            onChange={({ target }) => chooseOperator(target.value)}
          >
            <option value="" disabled>
              {t("ruleBlock.chooseComparison", {}, { default: "Choose a comparison" })}
            </option>
            {allowed.map((operator) => (
              <option key={operator} value={operator}>
                {operatorLabel(t, operator)}
              </option>
            ))}
          </select>
        </label>
      )}

      {source && !task?.isExternal && rule.variable && (
        <div className="ruleField">
          <ValueInput
            t={t}
            rule={isCheckbox ? { ...rule, operator: "equals" } : rule}
            variable={known}
            onChange={(value) => setRule({ value })}
          />
        </div>
      )}

      {problems.length > 0 && (
        <ul className="ruleProblems">
          {problems.map((problem) => (
            <li key={problem.problem}>{problemMessage(t, problem.problem)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// The key of a (block, variable) pair in the tester's answers
const answerKey = (source, variable) => `${source}\u0000${variable}`;

// The select value of an answer the select has no option for (a value a
// preview reported in another form): it is kept as it is
const AS_REPORTED = "__reported__";

/** A kind of value, as the tester names it ("a number", "a list"…). */
function kindLabel(t, kind) {
  if (kind === "list") return t("ruleBlock.type.list", {}, { default: "a list" });
  if (kind === "other") {
    return t("ruleBlock.type.other", {}, { default: "something else" });
  }
  return typeLabel(t, kind);
}

/**
 * One answer to try: shaped like the question (its options, selected or
 * not) and giving the value a run would save, so the rule sees the same.
 * An empty field is "not answered". A value a preview reported is shown as
 * it arrived, with its kind, and a hint when the rule compares it another
 * way than it came.
 */
function TesterInput({ t, pair, known, value, reported, onChange, onRetype }) {
  const label = known?.label || pair.variable;
  const noAnswer = t("ruleBlock.tester.noAnswer", {}, { default: "No answer" });
  const valueType = known?.valueType || pair.rule.valueType;
  const shownAsReported =
    !!reported && Object.is(reported.value, value) && value !== undefined;
  const reportedOption = (
    <option value={AS_REPORTED}>{valueText(value)}</option>
  );

  let field;
  if (valueType === "yesno") {
    const [yes, no] = yesNoLabels(t, known?.format || pair.rule.format);
    let current = value === undefined ? "" : AS_REPORTED;
    if (value === true) current = "true";
    if (value === false) current = "false";
    field = (
      <select
        aria-label={label}
        value={current}
        onChange={({ target }) => {
          if (target.value === AS_REPORTED) return;
          onChange(target.value === "" ? undefined : target.value === "true");
        }}
      >
        <option value="">{noAnswer}</option>
        <option value="true">{yes}</option>
        <option value="false">{no}</option>
        {current === AS_REPORTED && reportedOption}
      </select>
    );
  } else if (known?.answers?.length) {
    const listed = known.answers.some((option) => option.answer === value);
    let current = "";
    if (listed) current = value;
    else if (value !== undefined) current = AS_REPORTED;
    field = (
      <select
        aria-label={label}
        value={current}
        onChange={({ target }) => {
          if (target.value === AS_REPORTED) return;
          onChange(target.value || undefined);
        }}
      >
        <option value="">{noAnswer}</option>
        {known.answers.map((option) => (
          <option key={option.answer} value={option.answer}>
            {option.text}
          </option>
        ))}
        {current === AS_REPORTED && reportedOption}
      </select>
    );
  } else {
    // as typed: a survey saves numbers as text too
    field = (
      <input
        type="text"
        aria-label={label}
        placeholder={noAnswer}
        value={value === undefined ? "" : valueText(value)}
        onChange={({ target }) => onChange(target.value === "" ? undefined : target.value)}
      />
    );
  }

  const suggested = shownAsReported ? suggestedType(pair.rule, value) : null;
  const canSwitch = suggested && typeChoices(known).includes(suggested);

  return (
    <div className="ruleField">
      <label>
        <span>{label}</span>
        {field}
      </label>
      {reported && (
        <p className="ruleTesterReported">
          {reported.value === undefined
            ? t("ruleBlock.tester.notReported", {}, {
                default: "The preview did not report this answer.",
              })
            : t(
                "ruleBlock.tester.reportedAs",
                { value: valueText(reported.value), kind: kindLabel(t, reported.type) },
                { default: "The preview reported {{value}} ({{kind}})." }
              )}
        </p>
      )}
      {canSwitch && (
        <p className="ruleHint">
          {t(
            "ruleBlock.tester.typeHint",
            { kind: kindLabel(t, reported.type), type: typeLabel(t, pair.rule.valueType) },
            { default: "This answer came as {{kind}}, but the rule compares it as {{type}}." }
          )}{" "}
          <Button
            variant="subtle"
            type="button"
            onClick={() => onRetype(pair.source, pair.variable, suggested)}
          >
            {t("ruleBlock.tester.compareAs", { type: typeLabel(t, suggested) }, {
              default: "Compare as {{type}}",
            })}
          </Button>
        </p>
      )}
    </div>
  );
}

/**
 * The values a block's preview reported that no rule tests yet, each of
 * which can start a new branch (useful for a variable the task does not
 * document).
 */
function OtherReportedValues({ t, values, onUse }) {
  if (!values.length) return null;
  return (
    <details className="ruleTesterOther">
      <summary>
        {t("ruleBlock.tester.otherValues", { count: values.length }, {
          default: "Other values this block reported ({{count}})",
        })}
      </summary>
      <ul>
        {values.map((entry) => (
          <li key={entry.variable}>
            <span>
              <code>{entry.variable}</code> = {valueText(entry.value) || "—"} (
              {kindLabel(t, entry.type)})
            </span>
            {["number", "text", "yesno"].includes(entry.type) && (
              <Button variant="subtle" type="button" onClick={() => onUse(entry)}>
                {t("ruleBlock.tester.useInBranch", {}, {
                  default: "Test in a new branch",
                })}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * A block whose answers the branches test: its answers to try and, for a
 * task that runs here, "Run a preview" to fill them from a real run.
 */
function TesterBlock({
  t,
  source,
  pairs,
  answers,
  reported,
  runPreview,
  onAnswer,
  onReported,
  onRetype,
  onUse,
}) {
  const { task, variables } = useRuleVariables(source);
  const blockName = source.subtitle ? `${source.name} · ${source.subtitle}` : source.name;
  const canPreview = !!runPreview && !!source.componentID && !!task && !task.isExternal;
  const byVariable = new Map((reported || []).map((entry) => [entry.variable, entry]));
  const tested = new Set(pairs.map((pair) => pair.variable));

  const preview = () =>
    runPreview(source.componentID, (aggregated) =>
      onReported(source.id, describeReportedValues(aggregated), aggregated)
    );

  return (
    <div className="ruleTesterBlock">
      <div className="ruleTesterBlockHeader">
        <strong>{blockName}</strong>
        {canPreview && (
          <Button variant="tonal" type="button" onClick={preview}>
            {reported
              ? t("ruleBlock.tester.runAgain", {}, { default: "Run the preview again" })
              : t("ruleBlock.tester.runPreview", {}, { default: "Run a preview" })}
          </Button>
        )}
      </div>
      {canPreview && !reported && (
        <p className="ruleHint">
          {t("ruleBlock.tester.previewHint", {}, {
            default:
              "Take the task as a participant would: the answers it reports fill in below. Nothing is saved.",
          })}
        </p>
      )}
      {reported && !reported.length && (
        <p className="ruleHint">
          {t("ruleBlock.tester.nothingReported", {}, {
            default: "The preview reported no values.",
          })}
        </p>
      )}
      {pairs.map((pair) => {
        const key = answerKey(pair.source, pair.variable);
        let reportedEntry;
        if (reported) {
          reportedEntry = byVariable.get(pair.variable) || { value: undefined };
        }
        return (
          <TesterInput
            key={key}
            t={t}
            pair={pair}
            known={variables.find((v) => v.variable === pair.variable)}
            value={answers[key]}
            reported={reportedEntry}
            onChange={(value) => onAnswer(key, value)}
            onRetype={onRetype}
          />
        );
      })}
      <OtherReportedValues
        t={t}
        values={(reported || []).filter((entry) => !tested.has(entry.variable))}
        onUse={(entry) => onUse(source.id, entry)}
      />
    </div>
  );
}

/** Why a branch's rule held or not, in a few words. */
function reasonText(t, entry) {
  const { explanation, tested } = entry;
  if (!explanation) {
    return t("ruleBlock.tester.noRule", {}, { default: "No rule yet" });
  }
  const reasons = {
    matches: t("ruleBlock.tester.matches", {}, { default: "The rule matches" }),
    noMatch: t("ruleBlock.tester.noMatch", {}, {
      default: "The rule does not match",
    }),
    missing: t("ruleBlock.tester.missing", {}, {
      default: "No answer: only \"was not answered\" matches",
    }),
    notANumber: t("ruleBlock.tester.notANumber", { value: valueText(tested) }, {
      default: "\"{{value}}\" is not a number",
    }),
    ruleNotANumber: t("ruleBlock.tester.ruleNotANumber", {}, {
      default: "The rule's value is not a number",
    }),
    notYesNo: t("ruleBlock.tester.notYesNo", { value: valueText(tested) }, {
      default: "\"{{value}}\" is not yes or no",
    }),
    ruleNotYesNo: t("ruleBlock.tester.ruleNotYesNo", {}, {
      default: "The rule's value is not yes or no",
    }),
    notAnOption: t("ruleBlock.tester.notAnOption", { value: valueText(tested) }, {
      default: "\"{{value}}\" is not an answer on the scale",
    }),
    operatorNotForType: t("ruleBlock.tester.operatorNotForType", {}, {
      default: "The comparison does not suit this kind of answer",
    }),
    unknownOperator: t("ruleBlock.tester.unknownOperator", {}, {
      default: "Choose a comparison",
    }),
  };
  return reasons[explanation.reason] || explanation.reason;
}

/**
 * "Try a value": answers typed in here, or reported by a preview run of the
 * block, are run through the branches as they are now (before Update), with
 * the same code a participant's run uses, to show which branch would be
 * followed and why. Nothing is saved; closing the panel forgets them.
 */
function RuleTester({ t, branches, sources, runPreview, onRetype, onUse }) {
  const [answers, setAnswers] = useState({});
  // block id → the values its latest preview reported
  const [reported, setReported] = useState({});

  // the blocks the branches test, in order, with the answers tested in each
  const groups = [];
  branches.forEach((branch) => {
    const rule = branch.rule || {};
    const source = sources.find((s) => s.id === rule.source);
    if (branch.isDefault || !source) return;
    let group = groups.find((g) => g.source.id === source.id);
    if (!group) {
      group = { source, pairs: [] };
      groups.push(group);
    }
    const variable = plainVariableName(rule.variable);
    if (variable && !group.pairs.some((p) => p.variable === variable)) {
      group.pairs.push({ source: source.id, variable, rule });
    }
  });
  if (!groups.length) return null;

  const { chosen, branches: explained } = explainBranches({
    branches,
    valueOf: (source, variable) => answers[answerKey(source, variable)],
  });
  const branchName = (entry) => entry.branchLabel || entry.branchName;
  const chosenEntry = explained.find((entry) => entry.branchName === chosen.branchName);

  const takeReport = (sourceId, values, aggregated) => {
    setReported((previous) => ({ ...previous, [sourceId]: values }));
    // every answer of this block that a rule tests, reported or not
    const filled = {};
    groups
      .filter((group) => group.source.id === sourceId)
      .forEach((group) =>
        group.pairs.forEach((pair) => {
          filled[answerKey(sourceId, pair.variable)] = aggregated?.[pair.variable];
        })
      );
    setAnswers((previous) => ({ ...previous, ...filled }));
  };

  return (
    <section className="ruleTester" aria-labelledby="ruleTesterTitle">
      <h2 id="ruleTesterTitle">
        {t("ruleBlock.tester.title", {}, { default: "Try a value" })}
      </h2>
      <p className="ruleHint">
        {t("ruleBlock.tester.intro", {}, {
          default:
            "Enter answers to see which branch a participant who gave them would follow. Nothing is saved.",
        })}
      </p>
      {groups.map((group) => (
        <TesterBlock
          key={group.source.id}
          t={t}
          source={group.source}
          pairs={group.pairs}
          answers={answers}
          reported={reported[group.source.id]}
          runPreview={runPreview}
          onAnswer={(key, value) =>
            setAnswers((previous) => ({ ...previous, [key]: value }))
          }
          onReported={takeReport}
          onRetype={onRetype}
          onUse={onUse}
        />
      ))}
      <p className="ruleTesterChosen" aria-live="polite">
        {t("ruleBlock.tester.wouldFollow", {}, { default: "Would follow:" })}{" "}
        <strong>{chosenEntry ? branchName(chosenEntry) : "—"}</strong>
      </p>
      <ul className="ruleTesterBranches">
        {explained.map((entry) => {
          const isChosen = entry.branchName === chosen.branchName;
          let reason;
          if (entry.isDefault) {
            reason = isChosen
              ? t("ruleBlock.tester.noneMatched", {}, {
                  default: "No rule above matches",
                })
              : t("ruleBlock.tester.notReached", {}, {
                  default: "Not reached: a rule above matches",
                });
          } else {
            reason = reasonText(t, entry);
          }
          const holds = entry.isDefault ? isChosen : entry.explanation?.holds;
          return (
            <li key={entry.branchName} className={isChosen ? "isChosen" : undefined}>
              <span aria-hidden className={holds ? "ruleTesterYes" : "ruleTesterNo"}>
                {holds ? "✓" : "✗"}
              </span>
              <span>
                <strong>{branchName(entry)}</strong> · {reason}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The settings of a conditional branching block: its branches, each with a
 * rule on an earlier answer, tried in order, and the default branch last.
 */
export default function RuleSettings({
  node,
  canvas,
  close,
  markStudyChanged,
  runPreview,
}) {
  const { t } = useTranslation("builder");
  const defaultLabel = t("ruleBlock.otherwiseLabel", {}, {
    default: "Everyone else",
  });
  const [branches, setBranches] = useState(() =>
    withDefaultLast(canvas?.getRuleBranches?.(node), defaultLabel)
  );
  const sources = useMemo(
    () => canvas?.getRuleSources?.(node) || [],
    [canvas, node]
  );
  const problems = canvas?.getRuleProblems?.(node, branches) || [];
  const ruled = branches.filter((branch) => !branch.isDefault);
  const fallback = branches[branches.length - 1];

  const setRuled = (next) => setBranches([...next, fallback]);
  const updateBranch = (name, patch) =>
    setBranches((previous) =>
      previous.map((branch) =>
        branch.name === name ? { ...branch, ...patch } : branch
      )
    );
  const moveBranch = (index, step) => {
    const next = [...ruled];
    const [moved] = next.splice(index, 1);
    next.splice(index + step, 0, moved);
    setRuled(next);
  };
  const addBranch = (rule) =>
    setRuled([
      ...ruled,
      {
        name: uniqid.time(),
        label: t("ruleBlock.branchDefault", { number: ruled.length + 1 }, {
          default: "Branch {{number}}",
        }),
        ...(rule ? { rule } : {}),
      },
    ]);
  // the tester's "Compare as": every branch testing that answer
  const retypeAnswer = (source, variable, valueType) =>
    setBranches((previous) =>
      previous.map((branch) =>
        !branch.isDefault &&
        branch.rule?.source === source &&
        branch.rule?.variable === variable
          ? { ...branch, rule: retypeRule(branch.rule, valueType, null) }
          : branch
      )
    );

  const update = () => {
    canvas?.setRuleBranches(
      node,
      branches.map((branch) => {
        const out = { name: branch.name, label: branch.label };
        if (branch.isDefault) out.isDefault = true;
        else if (branch.rule && Object.keys(branch.rule).length) {
          out.rule = branch.rule;
        }
        return out;
      })
    );
    markStudyChanged?.();
    close();
  };

  const blockProblems = problems.filter((problem) => !problem.branchName);

  return (
    <div className="blockPanel">
      <div className="blockPanelHeader">
        <div className="blockPanelTitle">
          <h1>{node?.options?.name}</h1>
          {node?.options?.details ? (
            <p className="blockPanelMuted">{node.options.details}</p>
          ) : null}
        </div>
        <div className="blockPanelHeaderMain">
          <div className="blockPanelActions">
            <Button variant="filled" type="button" onClick={update}>
              {t("modal.update", {}, { default: "Update" })}
            </Button>
          </div>
          <IconButton
            variant="subtle"
            elevated={false}
            ariaLabel={t("blockPanel.close", {}, { default: "Close" })}
            title={t("blockPanel.close", {}, { default: "Close" })}
            onClick={() => close()}
            icon={<span aria-hidden>&times;</span>}
          />
        </div>
      </div>
      <div className="blockPanelBody">
        <div className="ruleEditor">
          <p className="ruleIntro">
            {t("ruleBlock.intro", {}, {
              default:
                "Participants follow the first branch whose rule matches an answer they gave earlier; everyone else follows the last branch. To assign participants at random, use a between-subjects design block instead.",
            })}
          </p>

          {!sources.length && (
            <p className="ruleHint">
              {t("ruleBlock.noSourcesHint", {}, {
                default:
                  "Link a task or survey before this block: rules test the answers of blocks that run earlier.",
              })}
            </p>
          )}

          {blockProblems.length > 0 && (
            <ul className="ruleProblems">
              {blockProblems.map((problem) => (
                <li key={problem.problem}>{problemMessage(t, problem.problem)}</li>
              ))}
            </ul>
          )}

          {ruled.map((branch, index) => (
            <BranchEditor
              key={branch.name}
              t={t}
              branch={branch}
              index={index}
              count={ruled.length}
              sources={sources}
              problems={problems.filter((p) => p.branchName === branch.name)}
              onChange={(patch) => updateBranch(branch.name, patch)}
              onMove={(step) => moveBranch(index, step)}
              onRemove={() =>
                setRuled(ruled.filter((other) => other.name !== branch.name))
              }
            />
          ))}

          <div className="ruleAdd">
            <Button
              variant="subtle"
              type="button"
              leadingIcon={<span aria-hidden style={ADD_ICON} />}
              onClick={() => addBranch()}
            >
              {t("ruleBlock.addBranch", {}, { default: "Add branch" })}
            </Button>
          </div>

          <div className="ruleBranch ruleBranchDefault">
            <input
              type="text"
              aria-label={t("ruleBlock.branchName", {}, { default: "Branch name" })}
              value={fallback.label || ""}
              onChange={({ target }) =>
                updateBranch(fallback.name, { label: target.value })
              }
            />
            <p className="ruleHint">
              {t("ruleBlock.otherwiseHint", {}, {
                default:
                  "Everyone else: participants whose answers match no rule above, or who gave no answer.",
              })}
            </p>
          </div>

          <RuleTester
            t={t}
            branches={branches}
            sources={sources}
            runPreview={runPreview}
            onRetype={retypeAnswer}
            onUse={(source, entry) => addBranch(ruleForReported(source, entry))}
          />
        </div>
      </div>
    </div>
  );
}
