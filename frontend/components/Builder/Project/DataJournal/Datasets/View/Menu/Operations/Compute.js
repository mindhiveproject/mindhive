"use client";

import { useEffect, useMemo } from "react";
import useTranslation from "next-translate/useTranslation";

import DropdownSelect from "../../../../../../../DesignSystem/DropdownSelect";
import { normalizeVariableName } from "../../../../../../../../lib/normalizeVariableName";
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

const roundNumber = ({ num, digits }) => {
  if (digits < 0) {
    digits = 0;
  }
  const mult = 10 ** digits;
  return Math.round(num * mult) / mult;
};

const computeValue = ({ operation, var1, var2, row, selectedVariables }) => {
  switch (operation) {
    case "add":
      return isNaN(var1) || isNaN(var2) ? null : var1 + var2;
    case "subtract":
      return isNaN(var1) || isNaN(var2) ? null : var1 - var2;
    case "multiply":
      return isNaN(var1) || isNaN(var2) ? null : var1 * var2;
    case "divide":
      return isNaN(var1) || isNaN(var2) ? null : var1 / var2;
    case "average":
      if (Array.isArray(selectedVariables) && selectedVariables.length > 0) {
        const validValues = selectedVariables
          .map((variable) => parseFloat(row[variable]))
          .filter((value) => !isNaN(value));
        const sum = validValues.reduce((acc, value) => acc + value, 0);
        if (validValues.length > 0) {
          const num = sum / validValues.length;
          return roundNumber({ num, digits: 2 });
        }
        return null;
      }
      return null;

    default:
      throw new Error(`Unsupported operation: ${operation}`);
  }
};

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
      const selectedVariables = Array.isArray(inputs.selectedVariables)
        ? inputs.selectedVariables
        : [];
      updateDataset({
        updatedVariables: [
          ...variables,
          { field: name, editable: true, type: "user" },
        ],
        updatedData: data.map((row) => ({
          ...row,
          [name]: computeValue({
            var1: parseFloat(row[inputs.variable1]),
            var2: parseFloat(row[inputs.variable2]),
            row,
            selectedVariables,
            operation: inputs.operation,
          }),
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
