import { useMemo, useState } from "react";
import moment from "moment";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../../DesignSystem/Modal";
import Button from "../../../../DesignSystem/Button";
import Input from "../../../../DesignSystem/Input";
import DropdownSelect from "../../../../DesignSystem/DropdownSelect";
import Radio from "../../../../DesignSystem/Radio";
import Checkbox from "../../../../DesignSystem/Checkbox";

import {
  getStudyVersionName,
  getTranslatedStudyStatuses,
} from "../Participant/Results/Dataset";
import useSetDatasetsIncluded from "./useSetDatasetsIncluded";

const PREVIEW_LIMIT = 50;

const EMPTY_FILTERS = {
  minMinutes: "",
  maxMinutes: "",
  minBlocks: "",
  maxBlocks: "",
  startFrom: "",
  startTo: "",
  consents: {}, // consent id → "any" | "agreed" | "notAgreed"
  conditions: [],
  branches: [], // conditional branching, kept apart from conditions
  accountType: "any",
  versions: [],
  statuses: [],
};

// "" (or not a number) means no limit
function toNumber(value) {
  if (value === "" || value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function inRange(value, min, max) {
  if (min === null && max === null) return true;
  if (value === null || value === undefined) return false;
  if (min !== null && value < min) return false;
  if (max !== null && value > max) return false;
  return true;
}

// Whether a participant row (built in Table/Main.js) passes every filter that
// is set. Filters left empty don't narrow anything.
function matches(participant, filters) {
  const minMinutes = toNumber(filters.minMinutes);
  const maxMinutes = toNumber(filters.maxMinutes);
  if (!inRange(participant?.duration, minMinutes, maxMinutes)) return false;

  const minBlocks = toNumber(filters.minBlocks);
  const maxBlocks = toNumber(filters.maxBlocks);
  if (!inRange(participant?.numberCompleted || 0, minBlocks, maxBlocks))
    return false;

  // whole days, in the viewer's time zone, both ends included
  const from = filters.startFrom
    ? new Date(`${filters.startFrom}T00:00:00`).getTime()
    : null;
  const to = filters.startTo
    ? new Date(`${filters.startTo}T23:59:59.999`).getTime()
    : null;
  if (!inRange(participant?.startedAt, from, to)) return false;

  for (const [consentId, choice] of Object.entries(filters.consents)) {
    if (choice === "any") continue;
    const agreed = !!participant?.consentAgreed?.[consentId];
    if (choice === "agreed" && !agreed) return false;
    if (choice === "notAgreed" && agreed) return false;
  }

  if (
    filters.conditions.length &&
    !(participant?.conditionLabels || []).some((label) =>
      filters.conditions.includes(label)
    )
  )
    return false;

  if (
    filters.branches.length &&
    !(participant?.branchLabels || []).some((label) =>
      filters.branches.includes(label)
    )
  )
    return false;

  if (
    filters.accountType !== "any" &&
    participant?.accountType !== filters.accountType
  )
    return false;

  if (
    filters.versions.length &&
    !(participant?.studyVersionIds || []).some((version) =>
      filters.versions.includes(version)
    )
  )
    return false;

  if (
    filters.statuses.length &&
    !(participant?.studyStatusKeys || []).some((status) =>
      filters.statuses.includes(status)
    )
  )
    return false;

  return true;
}

// The participant's runs whose isIncluded is not already `isIncluded`. All of
// the participant's runs in this study, like the table's Analysis checkbox.
function runsToChange(participant, isIncluded) {
  return (participant?.datasets || [])
    .filter((dataset) => !!dataset?.isIncluded !== isIncluded)
    .map((dataset) => dataset?.id);
}

function formatMinutes(minutes) {
  if (minutes === null || minutes === undefined) return "";
  return minutes < 10 ? minutes.toFixed(1) : Math.round(minutes).toString();
}

/**
 * "Bulk include participants": filter the study's participants and include
 * (or exclude) all the matches in analysis at once. Nothing changes until the
 * person confirms.
 */
export default function BulkInclude({ study, participants, disabled }) {
  const { t } = useTranslation("builder");
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [action, setAction] = useState("include");
  const [applyOpposite, setApplyOpposite] = useState(false);
  const [result, setResult] = useState(null);

  const { setIncluded, running, progress } = useSetDatasetsIncluded({
    studyId: study?.id,
  });

  const setFilter = (key, value) => {
    setResult(null);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const consentForms = (study?.consent || []).filter((c) => c?.id);

  const conditionOptions = useMemo(() => {
    const labels = new Set();
    participants.forEach((p) =>
      (p?.conditionLabels || []).forEach((label) => labels.add(label))
    );
    return [...labels].sort().map((label) => ({ value: label, label }));
  }, [participants]);

  const branchOptions = useMemo(() => {
    const labels = new Set();
    participants.forEach((p) =>
      (p?.branchLabels || []).forEach((label) => labels.add(label))
    );
    return [...labels].sort().map((label) => ({ value: label, label }));
  }, [participants]);

  const versionOptions = useMemo(() => {
    const versions = new Set();
    participants.forEach((p) =>
      (p?.studyVersionIds || []).forEach((v) => versions.add(v))
    );
    return [...versions].map((versionId) => ({
      value: versionId,
      label: getStudyVersionName({ study, versionId }) || versionId,
    }));
  }, [participants, study]);

  const statusOptions = useMemo(() => {
    const labels = getTranslatedStudyStatuses(t);
    const statuses = new Set();
    participants.forEach((p) =>
      (p?.studyStatusKeys || []).forEach((s) => statuses.add(s))
    );
    return [...statuses].map((status) => ({
      value: status,
      label: labels[status] || status,
    }));
  }, [participants, t]);

  const isIncluded = action === "include";

  const { matched, toChange, othersToChange } = useMemo(() => {
    const matchedRows = [];
    const ids = [];
    const otherIds = [];
    participants.forEach((p) => {
      if (matches(p, filters)) {
        matchedRows.push(p);
        ids.push(...runsToChange(p, isIncluded));
      } else if (applyOpposite) {
        otherIds.push(...runsToChange(p, !isIncluded));
      }
    });
    return { matched: matchedRows, toChange: ids, othersToChange: otherIds };
  }, [participants, filters, isIncluded, applyOpposite]);

  const noFilters =
    Object.entries(filters).every(([key, value]) => {
      if (key === "consents")
        return Object.values(value).every((choice) => choice === "any");
      if (key === "accountType") return value === "any";
      return Array.isArray(value) ? !value.length : value === "";
    });

  const totalChanges = toChange.length + othersToChange.length;

  const close = () => {
    if (running) return;
    setOpen(false);
    setResult(null);
  };

  const apply = async () => {
    if (running || !totalChanges) return;
    const first = await setIncluded(toChange, isIncluded);
    const second = othersToChange.length
      ? await setIncluded(othersToChange, !isIncluded)
      : { ok: 0, failed: 0 };
    setResult({
      ok: first.ok + second.ok,
      failed: first.failed + second.failed,
    });
  };

  const consentChoices = [
    { value: "any", label: t("bulkInclude.consentAny", "Any answer") },
    { value: "agreed", label: t("bulkInclude.consentAgreed", "Agreed") },
    {
      value: "notAgreed",
      label: t("bulkInclude.consentNotAgreed", "Did not agree"),
    },
  ];

  const accountChoices = [
    { value: "any", label: t("bulkInclude.accountAny", "Any account") },
    { value: "USER", label: t("participantType.user", "User") },
    { value: "GUEST", label: t("participantType.guest", "Guest") },
  ];

  const applyLabel = isIncluded
    ? t(
        "bulkInclude.applyInclude",
        { count: matched.length },
        { default: "Include {{count}} participants" }
      )
    : t(
        "bulkInclude.applyExclude",
        { count: matched.length },
        { default: "Exclude {{count}} participants" }
      );

  return (
    <>
      <Button
        variant="outline"
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {t("bulkInclude.button", "Bulk include participants")}
      </Button>

      <Modal
        open={open}
        onClose={close}
        size="large"
        title={t("bulkInclude.title", "Bulk include participants")}
        actions={
          <>
            <Button variant="text" onClick={close} disabled={running}>
              {result
                ? t("bulkInclude.close", "Close")
                : t("bulkInclude.cancel", "Cancel")}
            </Button>
            {!result && (
              <Button
                onClick={apply}
                disabled={running || !totalChanges}
                tone={isIncluded ? "primary" : "warning"}
              >
                {running
                  ? t(
                      "bulkInclude.applying",
                      { done: progress.done, total: progress.total },
                      { default: "Updating {{done}} of {{total}} blocks…" }
                    )
                  : applyLabel}
              </Button>
            )}
          </>
        }
      >
        <StyledBulkInclude>
          <p className="intro">
            {t(
              "bulkInclude.intro",
              "Set the criteria below. Leave a field empty for no limit."
            )}
          </p>

          <div className="filters">
            <fieldset>
              <legend>
                {t("bulkInclude.duration", "Duration (minutes)")}
              </legend>
              <div className="range">
                <Input
                  type="number"
                  min="0"
                  label={t("bulkInclude.min", "Min")}
                  value={filters.minMinutes}
                  onChange={(v) => setFilter("minMinutes", v)}
                />
                <Input
                  type="number"
                  min="0"
                  label={t("bulkInclude.max", "Max")}
                  value={filters.maxMinutes}
                  onChange={(v) => setFilter("maxMinutes", v)}
                />
              </div>
            </fieldset>

            <fieldset>
              <legend>
                {t("bulkInclude.blocks", "Completed blocks")}
              </legend>
              <div className="range">
                <Input
                  type="number"
                  min="0"
                  step="1"
                  label={t("bulkInclude.min", "Min")}
                  value={filters.minBlocks}
                  onChange={(v) => setFilter("minBlocks", v)}
                />
                <Input
                  type="number"
                  min="0"
                  step="1"
                  label={t("bulkInclude.max", "Max")}
                  value={filters.maxBlocks}
                  onChange={(v) => setFilter("maxBlocks", v)}
                />
              </div>
            </fieldset>

            <fieldset>
              <legend>{t("bulkInclude.startDate", "Started")}</legend>
              <div className="range">
                <Input
                  type="date"
                  label={t("bulkInclude.from", "From")}
                  value={filters.startFrom}
                  onChange={(v) => setFilter("startFrom", v)}
                />
                <Input
                  type="date"
                  label={t("bulkInclude.to", "To")}
                  value={filters.startTo}
                  onChange={(v) => setFilter("startTo", v)}
                />
              </div>
            </fieldset>

            {consentForms.length > 0 && (
              <fieldset>
                <legend>
                  {t("bulkInclude.consent", "Consent protocol")}
                </legend>
                {consentForms.map((consent) => (
                  <div className="consentRow" key={consent.id}>
                    <span className="consentTitle">{consent.title}</span>
                    <DropdownSelect
                      portal
                      fitContent
                      ariaLabel={consent.title}
                      options={consentChoices}
                      value={filters.consents[consent.id] || "any"}
                      onChange={(v) =>
                        setFilter("consents", {
                          ...filters.consents,
                          [consent.id]: v,
                        })
                      }
                    />
                  </div>
                ))}
              </fieldset>
            )}

            {conditionOptions.length > 0 && (
              <fieldset>
                <legend>{t("bulkInclude.condition", "Condition")}</legend>
                <DropdownSelect
                  portal
                  multiple
                  ariaLabel={t("bulkInclude.condition", "Condition")}
                  placeholder={t("bulkInclude.anyCondition", "Any condition")}
                  options={conditionOptions}
                  value={filters.conditions}
                  onChange={(v) => setFilter("conditions", v)}
                />
              </fieldset>
            )}

            {branchOptions.length > 0 && (
              <fieldset>
                <legend>{t("bulkInclude.branch", "Branch")}</legend>
                <DropdownSelect
                  portal
                  multiple
                  ariaLabel={t("bulkInclude.branch", "Branch")}
                  placeholder={t("bulkInclude.anyBranch", "Any branch")}
                  options={branchOptions}
                  value={filters.branches}
                  onChange={(v) => setFilter("branches", v)}
                />
              </fieldset>
            )}

            <fieldset>
              <legend>{t("bulkInclude.accountType", "Account type")}</legend>
              <DropdownSelect
                portal
                ariaLabel={t("bulkInclude.accountType", "Account type")}
                options={accountChoices}
                value={filters.accountType}
                onChange={(v) => setFilter("accountType", v)}
              />
            </fieldset>

            {statusOptions.length > 0 && (
              <fieldset>
                <legend>{t("bulkInclude.status", "Study status")}</legend>
                <DropdownSelect
                  portal
                  multiple
                  ariaLabel={t("bulkInclude.status", "Study status")}
                  placeholder={t("bulkInclude.anyStatus", "Any status")}
                  options={statusOptions}
                  value={filters.statuses}
                  onChange={(v) => setFilter("statuses", v)}
                />
              </fieldset>
            )}

            {versionOptions.length > 1 && (
              <fieldset>
                <legend>{t("bulkInclude.version", "Study version")}</legend>
                <DropdownSelect
                  portal
                  multiple
                  ariaLabel={t("bulkInclude.version", "Study version")}
                  placeholder={t("bulkInclude.anyVersion", "Any version")}
                  options={versionOptions}
                  value={filters.versions}
                  onChange={(v) => setFilter("versions", v)}
                />
              </fieldset>
            )}
          </div>

          <div className="actionChoice">
            <label className="option">
              <Radio
                checked={isIncluded}
                onChange={() => {
                  setResult(null);
                  setAction("include");
                }}
                ariaLabel={t("bulkInclude.include", "Include matches")}
              />
              <span>{t("bulkInclude.include", "Include matches")}</span>
            </label>
            <label className="option">
              <Radio
                checked={!isIncluded}
                onChange={() => {
                  setResult(null);
                  setAction("exclude");
                }}
                ariaLabel={t("bulkInclude.exclude", "Exclude matches")}
              />
              <span>{t("bulkInclude.exclude", "Exclude matches")}</span>
            </label>
            <label className="option">
              <Checkbox
                checked={applyOpposite}
                onChange={(v) => {
                  setResult(null);
                  setApplyOpposite(v);
                }}
                ariaLabel={t(
                  "bulkInclude.applyOpposite",
                  "Do the opposite for everyone who doesn't match"
                )}
              />
              <span>
                {isIncluded
                  ? t(
                      "bulkInclude.excludeOthers",
                      "Also exclude everyone who doesn't match"
                    )
                  : t(
                      "bulkInclude.includeOthers",
                      "Also include everyone who doesn't match"
                    )}
              </span>
            </label>
          </div>

          <div className="summary" role="status">
            {result ? (
              <p>
                {t(
                  "bulkInclude.done",
                  { ok: result.ok },
                  { default: "Done: {{ok}} blocks updated." }
                )}
                {result.failed > 0 &&
                  " " +
                    t(
                      "bulkInclude.failed",
                      { failed: result.failed },
                      {
                        default:
                          "{{failed}} blocks could not be changed (you may not have permission).",
                      }
                    )}
              </p>
            ) : (
              <p>
                {t(
                  "bulkInclude.preview",
                  {
                    matched: matched.length,
                    total: participants.length,
                    changes: totalChanges,
                  },
                  {
                    default:
                      "{{matched}} of {{total}} participants match. {{changes}} blocks will change.",
                  }
                )}
                {noFilters &&
                  " " +
                    t(
                      "bulkInclude.noFilters",
                      "No criteria set: every participant matches."
                    )}
              </p>
            )}
          </div>

          {matched.length > 0 && (
            <div className="preview">
              <table>
                <thead>
                  <tr>
                    <th>{t("grid.publicReadableId", "Public Readable Id")}</th>
                    <th>{t("grid.startedAt", "Started At")}</th>
                    <th>{t("bulkInclude.minutes", "Minutes")}</th>
                    <th>{t("bulkInclude.blocksShort", "Blocks")}</th>
                    <th>{t("grid.condition", "Condition")}</th>
                    <th>{t("grid.accountType", "Account Type")}</th>
                  </tr>
                </thead>
                <tbody>
                  {matched.slice(0, PREVIEW_LIMIT).map((p) => (
                    <tr key={`${p.accountType}-${p.publicId}`}>
                      <td>{p.publicReadableId}</td>
                      <td>
                        {p.startedAt
                          ? moment(p.startedAt).format("MMM D, YYYY HH:mm")
                          : ""}
                      </td>
                      <td>{formatMinutes(p.duration)}</td>
                      <td>{p.numberCompleted || 0}</td>
                      <td>{p.condition}</td>
                      <td>{p.accountType}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {matched.length > PREVIEW_LIMIT && (
                <p className="more">
                  {t(
                    "bulkInclude.more",
                    { count: matched.length - PREVIEW_LIMIT },
                    { default: "…and {{count}} more" }
                  )}
                </p>
              )}
            </div>
          )}
        </StyledBulkInclude>
      </Modal>
    </>
  );
}

const StyledBulkInclude = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: #1a1a1a;

  .intro {
    margin: 0;
    color: #6a6a6a;
  }

  .filters {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  /* each filter is a card */
  fieldset {
    border: 1px solid #e6e6e6;
    border-radius: 12px;
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
    padding: 12px 16px 16px;
    margin: 0;
    min-width: 0;
  }

  legend {
    float: left;
    width: 100%;
    padding: 0;
    margin-bottom: 8px;
    font-weight: 600;
  }

  legend + * {
    clear: both;
  }

  .range {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .consentRow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 4px;
  }

  .consentTitle {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .actionChoice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 16px;
  }

  .option {
    display: inline-flex;
    align-items: center;
    cursor: pointer;
  }

  .summary p {
    margin: 0;
    font-weight: 600;
  }

  .preview {
    max-height: 280px;
    overflow: auto;
    border: 1px solid #e6e6e6;
    border-radius: 8px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  th,
  td {
    text-align: left;
    padding: 6px 10px;
    border-bottom: 1px solid #f3f3f3;
    white-space: nowrap;
  }

  th {
    position: sticky;
    top: 0;
    background: #fafafa;
    font-weight: 600;
  }

  .more {
    margin: 0;
    padding: 8px 10px;
    color: #6a6a6a;
  }
`;
