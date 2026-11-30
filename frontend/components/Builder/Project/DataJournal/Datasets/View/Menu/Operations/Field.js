"use client";

import useTranslation from "next-translate/useTranslation";

import Input from "../../../../../../../DesignSystem/Input";
import { normalizeVariableName } from "../../../../../../../../lib/normalizeVariableName";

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

/** Why a new column name can't be used, or null when it can. */
export function nameProblem(name, variables) {
  const trimmed = normalizeVariableName(name);
  if (!trimmed) return "empty";
  if ((variables || []).some((v) => normalizeVariableName(v?.field) === trimmed)) {
    return "taken";
  }
  return null;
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
