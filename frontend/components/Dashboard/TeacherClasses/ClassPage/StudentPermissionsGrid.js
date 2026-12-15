import { useEffect, useState } from "react";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import ToggleSwitch from "../../../DesignSystem/ToggleSwitch";
import {
  STUDENT_PERMISSION_KEYS,
  classSettingsObject,
  studentPermission,
} from "../../../../lib/classStudentPermissions";

const KEYS = STUDENT_PERMISSION_KEYS;

// Rows: what students make. Columns: what they may do with it. A cell is a
// toggle (one Class.settings key) or a short note when the class does not
// decide it. Two grids in the Settings tab: sharing and collaborators.
export const SHARING_GRID = {
  id: "sharing",
  columns: [{ id: "shareWithTeam", label: "Share with their team" }],
  rows: [
    {
      id: "journals",
      label: "Data journals",
      cells: { shareWithTeam: { key: KEYS.journalSharing } },
    },
    {
      id: "datasets",
      label: "Datasets",
      cells: { shareWithTeam: { key: KEYS.datasetSharing } },
    },
  ],
};

export const COLLABORATORS_GRID = {
  id: "collaborators",
  columns: [
    { id: "collaborators", label: "Add & remove collaborators" },
    { id: "multiplePerTemplate", label: "Make more than one per template" },
  ],
  rows: [
    {
      id: "boards",
      label: "Project boards",
      cells: {
        collaborators: { key: KEYS.boardCollaborators },
        // Off: one board per class template per student
        // (keystone/lib/boardPerTemplateLimit.js).
        multiplePerTemplate: { key: KEYS.multipleBoardsPerTemplate },
      },
    },
    {
      id: "studies",
      label: "Studies",
      cells: { collaborators: { key: KEYS.studyCollaborators } },
    },
    {
      id: "journals",
      label: "Data journals",
      cells: { collaborators: { key: KEYS.journalCollaborators } },
    },
    {
      id: "consents",
      label: "Consent protocols",
      cells: { collaborators: { key: KEYS.consentCollaborators } },
    },
  ],
};

const NOTES = {
  notApplicable: "—",
};

const ALL_KEYS = Object.values(KEYS);

function readValues(settings) {
  return Object.fromEntries(
    ALL_KEYS.map((key) => [key, studentPermission(settings, key)])
  );
}

/**
 * A student permissions grid of the class Settings tab (`grid` is
 * SHARING_GRID or COLLABORATORS_GRID): what students may do with the things
 * they make. Each toggle saves one Class.settings key
 * (lib/classStudentPermissions.js).
 */
export default function StudentPermissionsGrid({
  grid,
  hint,
  myclass,
  updateClassSettings,
  updating,
}) {
  const { t } = useTranslation("classes");
  const [values, setValues] = useState(() => readValues(myclass?.settings));

  const settingsSignature = JSON.stringify(readValues(myclass?.settings));
  useEffect(() => {
    setValues(JSON.parse(settingsSignature));
  }, [settingsSignature]);

  const save = (key, enabled) => {
    const previous = values[key];
    setValues((current) => ({ ...current, [key]: enabled }));
    updateClassSettings({
      variables: {
        settings: {
          ...classSettingsObject(myclass?.settings),
          [key]: enabled,
        },
      },
    }).catch((err) => {
      setValues((current) => ({ ...current, [key]: previous }));
      alert(
        err?.message ||
          t("studentPermissions.updateError", {}, {
            default: "Failed to update the student permission",
          })
      );
    });
  };

  const columnLabel = (column) =>
    t(`studentPermissions.${grid.id}.columns.${column.id}`, {}, { default: column.label });
  const rowLabel = (row) =>
    t(`studentPermissions.${grid.id}.rows.${row.id}`, {}, { default: row.label });

  return (
    <StyledGrid>
      <div className="studentPermissionsScroll">
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="visuallyHidden">
                  {t("studentPermissions.objectColumn", {}, {
                    default: "Student work",
                  })}
                </span>
              </th>
              {grid.columns.map((column) => (
                <th scope="col" key={column.id}>
                  {columnLabel(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{rowLabel(row)}</th>
                {grid.columns.map((column) => {
                  const cell = row.cells[column.id];
                  if (cell?.key) {
                    const checked = !!values[cell.key];
                    return (
                      <td key={column.id}>
                        <ToggleSwitch
                          checked={checked}
                          loading={updating}
                          onChange={(enabled) => save(cell.key, enabled)}
                          label={
                            checked
                              ? t("studentPermissions.allowed", {}, {
                                  default: "Allowed",
                                })
                              : t("studentPermissions.notAllowed", {}, {
                                  default: "Not allowed",
                                })
                          }
                          aria-label={`${rowLabel(row)}: ${columnLabel(column)}`}
                        />
                      </td>
                    );
                  }
                  const note = cell?.note || "notApplicable";
                  return (
                    <td key={column.id} className="studentPermissionsNote">
                      {t(`studentPermissions.notes.${note}`, {}, {
                        default: NOTES[note],
                      })}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hint ? <p className="classDescriptionSettingsHint">{hint}</p> : null}
    </StyledGrid>
  );
}

const StyledGrid = styled.div`
  display: grid;
  gap: 12px;

  .studentPermissionsScroll {
    overflow-x: auto;
    border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-radius: 16px;
    background: var(--MH-Theme-Neutrals-White, #ffffff);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 560px;
  }

  th,
  td {
    padding: 14px 20px;
    text-align: left;
    vertical-align: middle;
    border-bottom: 1px solid var(--MH-Theme-Neutrals-Light, #ece9e6);
  }

  tbody tr:last-child th,
  tbody tr:last-child td {
    border-bottom: none;
  }

  thead th {
    font: var(--MH-Type-Label-Large, 600 14px/20px sans-serif);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    background: var(--MH-Theme-Neutrals-Lighter, #fbfbfa);
  }

  tbody th {
    font: var(--MH-Type-Body-Base);
    font-weight: 600;
    color: var(--MH-Theme-Neutrals-Black, #171717);
    white-space: nowrap;
  }

  .studentPermissionsNote {
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .visuallyHidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  p {
    margin: 0;
  }
`;
