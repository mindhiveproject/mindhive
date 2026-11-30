"use client";

import { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import ButtonGroup from "../../../../../../../DesignSystem/ButtonGroup";
import DropdownSelect from "../../../../../../../DesignSystem/DropdownSelect";
import Input from "../../../../../../../DesignSystem/Input";
import { normalizeVariableName } from "../../../../../../../../lib/normalizeVariableName";
import {
  RECIPE_VERSION,
  asNumber,
  deriveValue,
} from "../../../../../../../../lib/dataJournalDerivations";
import { Field, FIELDS_STYLE, M, NameInput, nameProblem } from "./Field";

const StyledRecodeTable = styled.table`
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
  border-radius: 8px;
  overflow: hidden;

  th {
    text-align: left;
    padding: 8px 12px;
    background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  td {
    padding: 6px 12px;
    border-top: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    color: var(--MH-Theme-Neutrals-Black, #171717);
    vertical-align: middle;
  }

  td:first-child {
    width: 40%;
    word-break: break-word;
  }

  .DesignSystem-RecodeArrow {
    color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    width: 24px;
    padding: 0;
    text-align: center;
  }
`;

const EMPTY_STYLE = {
  margin: 0,
  padding: 16,
  borderRadius: 8,
  background: "var(--MH-Theme-Neutrals-Lighter, #f3f3f3)",
  color: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
};

export function canSubmitRecode(inputs, variables) {
  return !nameProblem(inputs?.name, variables) && Boolean(inputs?.oldVariable);
}

export default function Recode({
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
  const [replacementValues, setReplacementValues] = useState({});
  const [saveAs, setSaveAs] = useState("number");

  const source = inputs?.oldVariable;
  const uniqueValues = useMemo(() => {
    if (!source) return [];
    return [...new Set(data.map((row) => row[source]))].filter(
      (value) => value !== "" && value != null,
    );
  }, [data, source]);

  useEffect(() => {
    setReplacementValues(
      uniqueValues.reduce((acc, val) => ({ ...acc, [val]: val }), {}),
    );
  }, [uniqueValues]);

  useEffect(() => {
    submitRef.current = () => {
      if (!canSubmitRecode(inputs, variables)) return;
      const name = normalizeVariableName(inputs.name);
      // the recipe lets rows that arrive later get their value too; a value
      // not in the mapping (a later participant's answer) stays blank
      const derived = {
        v: RECIPE_VERSION,
        op: "recode",
        source: inputs.oldVariable,
        mapping: Object.fromEntries(
          Object.entries(replacementValues).map(([k, val]) => [String(k), val]),
        ),
        saveAs,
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
  }, [
    data,
    variables,
    inputs,
    replacementValues,
    saveAs,
    updateDataset,
    onSuccess,
    submitRef,
  ]);

  const originalLabel = t(`${M}.labels.originalValue`, {}, {
    default: "Original value",
  });
  const replacementLabel = t(`${M}.labels.replacementValue`, {}, {
    default: "New value",
  });

  const nonNumericCount = uniqueValues.filter(
    (value) =>
      String(replacementValues[value] ?? "").trim() !== "" &&
      asNumber(replacementValues[value]) === null,
  ).length;

  let saveAsHint;
  if (saveAs === "text") {
    saveAsHint = t(`${M}.hints.saveAsText`, {}, {
      default: "All new values are saved as text, e.g. \"3\".",
    });
  } else if (nonNumericCount > 0) {
    saveAsHint = t(`${M}.hints.saveAsNumberMixed`, { count: nonNumericCount }, {
      default: "{{count}} value(s) aren't numbers and will be saved as text.",
    });
  } else {
    saveAsHint = t(`${M}.hints.saveAsNumber`, {}, {
      default: "Numeric values are saved as numbers, e.g. 3.",
    });
  }

  return (
    <div style={FIELDS_STYLE}>
      <Field
        label={t(`${M}.labels.variableToRecode`, {}, {
          default: "Variable to recode",
        })}
      >
        <DropdownSelect
          portal
          ariaLabel={t(`${M}.aria.variableToRecode`, {}, {
            default: "Variable to recode",
          })}
          placeholder={t(`${M}.placeholders.selectVariable`, {}, {
            default: "Select variable",
          })}
          value={source ?? ""}
          onChange={(next) => setInput("oldVariable", next)}
          options={variableOptions}
          searchableSingle
        />
      </Field>

      <NameInput
        value={inputs?.name}
        onChange={(next) => setInput("name", next)}
        variables={variables}
      />

      {source ? (
        <Field
          label={t(`${M}.labels.recodeValues`, {}, { default: "Values" })}
          hint={t(`${M}.hints.recode`, {}, {
            default: "Empty cells stay empty in the new column.",
          })}
        >
          {uniqueValues.length > 0 ? (
            <StyledRecodeTable>
              <thead>
                <tr>
                  <th className="MH-Type-Label-Small">{originalLabel}</th>
                  <th className="DesignSystem-RecodeArrow" aria-hidden="true" />
                  <th className="MH-Type-Label-Small">{replacementLabel}</th>
                </tr>
              </thead>
              <tbody>
                {uniqueValues.map((value) => (
                  <tr key={String(value)}>
                    <td className="MH-Type-Body-Base">{String(value)}</td>
                    <td className="DesignSystem-RecodeArrow" aria-hidden="true">
                      →
                    </td>
                    <td>
                      <Input
                        aria-label={`${replacementLabel}: ${String(value)}`}
                        value={String(replacementValues[value] ?? "")}
                        onChange={(next) =>
                          setReplacementValues((prev) => ({
                            ...prev,
                            [value]: next,
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </StyledRecodeTable>
          ) : (
            <p className="MH-Type-Body-Small" style={EMPTY_STYLE}>
              {t(`${M}.empty.noValues`, {}, {
                default: "This variable has no values to recode.",
              })}
            </p>
          )}
        </Field>
      ) : null}

      {source && uniqueValues.length > 0 ? (
        <Field
          label={t(`${M}.labels.saveAs`, {}, { default: "Save new values as" })}
          hint={saveAsHint}
        >
          <ButtonGroup
            size="XSmall"
            selectionMode="single"
            selectionRequired
            value={saveAs}
            onChange={(next) => setSaveAs(Array.isArray(next) ? next[0] : next)}
            items={[
              {
                value: "number",
                label: t(`${M}.saveAs.number`, {}, { default: "Numbers" }),
              },
              {
                value: "text",
                label: t(`${M}.saveAs.text`, {}, { default: "Text" }),
              },
            ]}
          />
        </Field>
      ) : null}
    </div>
  );
}
