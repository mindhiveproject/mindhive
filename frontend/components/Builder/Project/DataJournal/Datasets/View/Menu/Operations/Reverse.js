"use client";

import { useEffect } from "react";
import useTranslation from "next-translate/useTranslation";

import DropdownSelect from "../../../../../../../DesignSystem/DropdownSelect";
import Input from "../../../../../../../DesignSystem/Input";
import {
  RECIPE_VERSION,
  deriveValue,
} from "../../../../../../../../lib/dataJournalDerivations";
import { Field, FIELDS_STYLE, M, nameProblem, shownName } from "./Field";

const FIELD_STACK = { display: "flex", flexDirection: "column", gap: 4 };

const ROW_STYLE = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 16,
};

const parseBound = (raw) => {
  if (raw == null || String(raw).trim() === "") return NaN;
  const n = Number(raw);
  return Number.isInteger(n) ? n : NaN;
};

/** Why the min/max pair can't be used: "min", "max", "order", "empty", or null when fine. */
function scaleProblem(inputs) {
  const rawMin = String(inputs?.minValue ?? "").trim();
  const rawMax = String(inputs?.maxValue ?? "").trim();
  if (rawMin !== "" && isNaN(parseBound(rawMin))) return "min";
  if (rawMax !== "" && isNaN(parseBound(rawMax))) return "max";
  if (rawMin === "" || rawMax === "") return "empty";
  if (parseBound(rawMin) >= parseBound(rawMax)) return "order";
  return null;
}

/** `<shown name>_reversed`, so a renamed column's copy carries its new name. */
export const reversedName = (field, variables) => {
  const source = (variables || []).find((v) => v?.field === field);
  return `${source ? shownName(source) : field}_reversed`;
};

export function canSubmitReverse(inputs, variables) {
  return (
    Boolean(inputs?.variable) &&
    !nameProblem(reversedName(inputs.variable, variables), variables) &&
    scaleProblem(inputs) === null
  );
}

export default function Reverse({
  data,
  variables,
  variableOptions,
  inputs,
  setInput,
  updateDataset,
  submitRef,
  onSuccess,
}) {
  const { t } = useTranslation("builder");

  useEffect(() => {
    submitRef.current = () => {
      if (!canSubmitReverse(inputs, variables)) return;
      const minValue = parseBound(inputs.minValue);
      const maxValue = parseBound(inputs.maxValue);
      const name = reversedName(inputs.variable, variables);
      // the recipe lets rows that arrive later get their value too
      const derived = {
        v: RECIPE_VERSION,
        op: "reverse",
        source: inputs.variable,
        min: minValue,
        max: maxValue,
      };
      updateDataset({
        updatedVariables: [
          ...variables,
          { field: name, editable: true, type: "user", derived },
        ],
        updatedData: data.map((row) => ({
          ...row,
          [name]: deriveValue(derived, row),
        })),
      });
      onSuccess();
    };
    return () => {
      submitRef.current = null;
    };
  }, [data, variables, inputs, updateDataset, onSuccess, submitRef]);

  const problem = scaleProblem(inputs);
  const intError = t(`${M}.errors.wholeNumber`, {}, {
    default: "Enter a whole number.",
  });
  let scaleHint = t(`${M}.hints.reverseScale`, {}, {
    default: "New value = min + max − value. On a 1–5 scale: 1 → 5, 2 → 4.",
  });
  if (problem === "order") {
    scaleHint = t(`${M}.errors.minBelowMax`, {}, {
      default: "Minimum must be lower than maximum.",
    });
  }
  const scaleHintStyle = {
    margin: 0,
    color:
      problem === "order"
        ? "var(--MH-Theme-Warning-Base, #b9261a)"
        : "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
  };

  const newName = inputs?.variable ? reversedName(inputs.variable, variables) : null;
  const nameTaken = newName && nameProblem(newName, variables) === "taken";

  let variableHint;
  if (nameTaken) {
    variableHint = t(`${M}.errors.reversedTaken`, { name: newName }, {
      default: "A column named {{name}} already exists.",
    });
  } else if (newName) {
    variableHint = t(`${M}.hints.reversedName`, { name: newName }, {
      default: "Creates a new column named {{name}}.",
    });
  }

  return (
    <div style={FIELDS_STYLE}>
      <Field
        label={t(`${M}.labels.variableToReverse`, {}, {
          default: "Variable to reverse",
        })}
        hint={variableHint}
      >
        <DropdownSelect
          portal
          ariaLabel={t(`${M}.aria.variableToReverse`, {}, {
            default: "Variable to reverse",
          })}
          placeholder={t(`${M}.placeholders.selectVariable`, {}, {
            default: "Select variable",
          })}
          value={inputs?.variable ?? ""}
          onChange={(next) => setInput("variable", next)}
          options={variableOptions}
          searchableSingle
        />
      </Field>
      <div style={FIELD_STACK}>
        <div style={ROW_STYLE}>
          <Input
            type="number"
            step={1}
            label={t(`${M}.labels.minValue`, {}, { default: "Scale minimum" })}
            placeholder={t(`${M}.placeholders.minValue`, {}, {
              default: "e.g. 1",
            })}
            value={String(inputs?.minValue ?? "")}
            onChange={(next) => setInput("minValue", next)}
            invalid={problem === "min" || problem === "order"}
            hint={problem === "min" ? intError : undefined}
          />
          <Input
            type="number"
            step={1}
            label={t(`${M}.labels.maxValue`, {}, { default: "Scale maximum" })}
            placeholder={t(`${M}.placeholders.maxValue`, {}, {
              default: "e.g. 5",
            })}
            value={String(inputs?.maxValue ?? "")}
            onChange={(next) => setInput("maxValue", next)}
            invalid={problem === "max" || problem === "order"}
            hint={problem === "max" ? intError : undefined}
          />
        </div>
        <p className="MH-Type-Body-Small" style={scaleHintStyle}>
          {scaleHint}
        </p>
      </div>
    </div>
  );
}
