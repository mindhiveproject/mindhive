"use client";

import useTranslation from "next-translate/useTranslation";

import Input from "../../../../../../../DesignSystem/Input";
import {
  normalizeVariableName,
  pyodideColumnNameFromVariable,
} from "../../../../../../../../lib/normalizeVariableName";

export const M = "dataJournal.datasetMenu.addColumnModal";

const FIELD_STYLE = { display: "flex", flexDirection: "column", gap: 4 };
const LABEL_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};
const HINT_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
};

export const FIELDS_STYLE = { display: "flex", flexDirection: "column", gap: 16 };

/** Label + control + optional hint, for controls (e.g. DropdownSelect) that have no label of their own. */
export function Field({ label, hint, children }) {
  return (
    <div style={FIELD_STYLE}>
      {label ? (
        <p className="MH-Type-Label-Base" style={LABEL_STYLE}>
          {label}
        </p>
      ) : null}
      {children}
      {hint ? (
        <p className="MH-Type-Body-Small" style={HINT_STYLE}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The name a column shows: its rename when it has one, otherwise its key. */
export const shownName = (variable) => pyodideColumnNameFromVariable(variable);

/**
 * Why a column name can't be used, or null when it can. A name clashes with
 * another column's key or its rename: both end up as headers, and renamed
 * data (Python, exports) would merge two columns under one name.
 * `exceptField` skips one column (the one being renamed).
 */
export function nameProblem(name, variables, exceptField) {
  const trimmed = normalizeVariableName(name);
  if (!trimmed) return "empty";
  const clash = (variables || []).some(
    (v) =>
      v?.field !== exceptField &&
      (normalizeVariableName(v?.field) === trimmed || shownName(v) === trimmed),
  );
  return clash ? "taken" : null;
}

/** Dropdown options for picking a column: shows its current name, keeps its key as the value. */
export function variableSelectOptions(variables) {
  return (variables || [])
    .filter((variable) => !variable?.hide && variable?.field)
    .map((variable) => {
      const field = String(variable.field);
      const shown = shownName(variable) || field;
      return { value: field, label: shown, searchText: field };
    });
}

/** The "New column name" input shared by copy / compute / recode. */
export function NameInput({ value, onChange, variables }) {
  const { t } = useTranslation("builder");
  const taken = nameProblem(value, variables) === "taken";
  return (
    <Input
      label={t(`${M}.labels.newName`, {}, { default: "New column name" })}
      placeholder={t(`${M}.placeholders.newName`, {}, {
        default: "e.g. total_score",
      })}
      value={value ?? ""}
      onChange={onChange}
      invalid={taken}
      hint={
        taken
          ? t(`${M}.errors.nameTaken`, {}, {
              default: "A column with this name already exists.",
            })
          : undefined
      }
      autoFocus
    />
  );
}
