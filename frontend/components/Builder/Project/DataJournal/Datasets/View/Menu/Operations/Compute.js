"use client";

import { useEffect, useMemo } from "react";
import useTranslation from "next-translate/useTranslation";

import DropdownSelect from "../../../../../../../DesignSystem/DropdownSelect";
import { normalizeVariableName } from "../../../../../../../../lib/normalizeVariableName";
import {
  RECIPE_VERSION,
  deriveValue,
} from "../../../../../../../../lib/dataJournalDerivations";
import { Field, FIELDS_STYLE, M, NameInput, nameProblem } from "./Field";

const OPERATIONS = [
  { value: "add", labelKey: "add", defaultLabel: "Addition (+)" },
  { value: "subtract", labelKey: "subtract", defaultLabel: "Subtraction (−)" },
  { value: "multiply", labelKey: "multiply", defaultLabel: "Multiplication (×)" },
  { value: "divide", labelKey: "divide", defaultLabel: "Division (÷)" },
  { value: "average", labelKey: "average", defaultLabel: "Average (x̄)" },
];

const BINARY = new Set(["add", "subtract", "multiply", "divide"]);

export function canSubmitCompute(inputs, variables) {
  if (nameProblem(inputs?.name, variables)) return false;
  if (BINARY.has(inputs?.operation)) {
    return Boolean(inputs?.variable1) && Boolean(inputs?.variable2);
  }
  if (inputs?.operation === "average") {
    return (
      Array.isArray(inputs?.selectedVariables) &&
      inputs.selectedVariables.length > 0
    );
  }
  return false;
}

export default function Compute({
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

  const operationOptions = useMemo(
    () =>
      OPERATIONS.map((o) => ({
        value: o.value,
        label: t(`${M}.computeOperations.${o.labelKey}`, {}, {
          default: o.defaultLabel,
        }),
      })),
    [t],
  );

  useEffect(() => {
    submitRef.current = () => {
      if (!canSubmitCompute(inputs, variables)) return;
      const name = normalizeVariableName(inputs.name);
      // the recipe lets rows that arrive later get their value too
      const derived =
        inputs.operation === "average"
          ? {
              v: RECIPE_VERSION,
              op: "compute",
              operation: "average",
              variables: inputs.selectedVariables.map(String),
            }
          : {
              v: RECIPE_VERSION,
              op: "compute",
              operation: inputs.operation,
              variable1: inputs.variable1,
              variable2: inputs.variable2,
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

  const variablePlaceholder = t(`${M}.placeholders.selectVariable`, {}, {
    default: "Select variable",
  });

  return (
    <div style={FIELDS_STYLE}>
      <Field label={t(`${M}.labels.operation`, {}, { default: "Operation" })}>
        <DropdownSelect
          portal
          ariaLabel={t(`${M}.aria.operation`, {}, { default: "Operation" })}
          placeholder={t(`${M}.placeholders.selectOperation`, {}, {
            default: "Select operation",
          })}
          value={inputs?.operation ?? ""}
          onChange={(next) => setInput("operation", next)}
          options={operationOptions}
        />
      </Field>

      {BINARY.has(inputs?.operation) && (
        <>
          <Field
            label={t(`${M}.labels.firstVariable`, {}, {
              default: "First variable",
            })}
          >
            <DropdownSelect
              portal
              ariaLabel={t(`${M}.aria.firstVariable`, {}, {
                default: "First variable",
              })}
              placeholder={variablePlaceholder}
              value={inputs?.variable1 ?? ""}
              onChange={(next) => setInput("variable1", next)}
              options={variableOptions}
              searchableSingle
            />
          </Field>
          <Field
            label={t(`${M}.labels.secondVariable`, {}, {
              default: "Second variable",
            })}
          >
            <DropdownSelect
              portal
              ariaLabel={t(`${M}.aria.secondVariable`, {}, {
                default: "Second variable",
              })}
              placeholder={variablePlaceholder}
              value={inputs?.variable2 ?? ""}
              onChange={(next) => setInput("variable2", next)}
              options={variableOptions}
              searchableSingle
            />
          </Field>
        </>
      )}

      {inputs?.operation === "average" && (
        <Field
          label={t(`${M}.labels.variablesForAverage`, {}, {
            default: "Variables to average",
          })}
          hint={t(`${M}.hints.average`, {}, {
            default:
              "Empty or non-numeric cells are skipped. Results are rounded to 2 decimals.",
          })}
        >
          <DropdownSelect
            portal
            multiple
            searchableMultiple
            ariaLabel={t(`${M}.aria.variablesForAverage`, {}, {
              default: "Variables for average",
            })}
            placeholder={t(`${M}.placeholders.selectVariables`, {}, {
              default: "Select variable(s)",
            })}
            value={
              Array.isArray(inputs?.selectedVariables)
                ? inputs.selectedVariables.map(String)
                : []
            }
            onChange={(next) => setInput("selectedVariables", next)}
            options={variableOptions}
          />
        </Field>
      )}

      <NameInput
        value={inputs?.name}
        onChange={(next) => setInput("name", next)}
        variables={variables}
      />
    </div>
  );
}
