"use client";

import { useEffect } from "react";
import useTranslation from "next-translate/useTranslation";

import DropdownSelect from "../../../../../../../DesignSystem/DropdownSelect";
import { normalizeVariableName } from "../../../../../../../../lib/normalizeVariableName";
import {
  RECIPE_VERSION,
  deriveValue,
} from "../../../../../../../../lib/dataJournalDerivations";
import { Field, FIELDS_STYLE, M, NameInput, nameProblem } from "./Field";

export function canSubmitCopy(inputs, variables) {
  return !nameProblem(inputs?.name, variables) && Boolean(inputs?.oldVariable);
}

export default function Copy({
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
      if (!canSubmitCopy(inputs, variables)) return;
      const name = normalizeVariableName(inputs.name);
      // the recipe lets rows that arrive later get their value too
      const derived = {
        v: RECIPE_VERSION,
        op: "copy",
        source: inputs.oldVariable,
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

  return (
    <div style={FIELDS_STYLE}>
      <Field
        label={t(`${M}.labels.sourceVariable`, {}, {
          default: "Variable to copy",
        })}
      >
        <DropdownSelect
          portal
          ariaLabel={t(`${M}.aria.variableToCopy`, {}, {
            default: "Variable to copy",
          })}
          placeholder={t(`${M}.placeholders.selectVariable`, {}, {
            default: "Select variable",
          })}
          value={inputs?.oldVariable ?? ""}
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
    </div>
  );
}
