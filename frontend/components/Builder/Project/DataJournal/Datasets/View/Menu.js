import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Accordion } from "semantic-ui-react";
import { saveAs } from "file-saver";
import moment from "moment";
import csvWithPlainNumbers from "../../../../../../lib/csvWithPlainNumbers";
import useTranslation from "next-translate/useTranslation";

import Tooltip from "../../../../../DesignSystem/Tooltip";
import Button from "../../../../../DesignSystem/Button";
import AddColumnModal from "./Menu/AddColumnModal";
import Variable from "./Menu/Variable";
import DeleteConfirmModal from "../../Helpers/DeleteConfirmModal";
import { getLastUpdatedDate } from "../../../../../../lib/dataJournalTimestamps";

function TaskAccordionItem({
  task,
  index,
  isOpen,
  handleClick,
  variables,
  renderFilteredVariableRows,
  t,
}) {
  const panelRef = useRef(null);
  const wasOpenRef = useRef(isOpen);

  useLayoutEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          panelRef.current?.focus({ preventScroll: false });
        });
      });
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const taskName = task?.name || "";
  const panelId = `dj-dataset-task-vars-${task?.testId ?? index}`;
  const triggerId = `${panelId}-trigger`;

  const expandLabel = t(
    "dataJournal.datasetMenu.taskAccordion.expand",
    {},
    { default: "Expand" },
  );
  const collapseLabel = t(
    "dataJournal.datasetMenu.taskAccordion.collapse",
    {},
    { default: "Collapse" },
  );
  const chipAria = isOpen
    ? t(
        "dataJournal.datasetMenu.taskAccordion.collapseChipAria",
        { name: taskName },
        { default: "Collapse variables for {{name}}" },
      )
    : t(
        "dataJournal.datasetMenu.taskAccordion.expandChipAria",
        { name: taskName },
        { default: "Expand variables for {{name}}" },
      );
  const panelAriaLabel = t(
    "dataJournal.datasetMenu.taskAccordion.panelAriaLabel",
    { name: taskName },
    { default: "Variables for {{name}}" },
  );

  const taskColumns = variables.filter(
    (column) =>
      column.type === "task" && column.testId === task?.testId,
  );

  return (
    <div>
      <Accordion.Title
        active={isOpen}
        index={index}
        onClick={handleClick}
        id={triggerId}
        aria-expanded={isOpen}
        aria-controls={panelId}
      >
        <div className="task">
          <div>
            <div className="title">{task?.name}</div>
            <div className="subtitle">
              {task?.subtitle}
              {isOpen &&
              task?.testId != null &&
              String(task.testId).trim() !== "" ? (
                <>
                  {task?.subtitle ? " - " : null}
                  {task.testId}
                </>
              ) : null}
            </div>
          </div>
          <Button
            variant="text"
            className="MH-Type-Label-Small"
            aria-label={chipAria}
            aria-expanded={isOpen}
            tabIndex={-1}
            style={{ height: 32, paddingLeft: 12, paddingRight: 12, gap: 4, color: "var(--mh-color-text-500)" }}
            leadingIcon={
              <img
                src={isOpen ? "/assets/icons/collapse.svg" : "/assets/icons/expand.svg"}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
              />
            }
          >
            {isOpen ? collapseLabel : expandLabel}
          </Button>
        </div>
      </Accordion.Title>
      <Accordion.Content active={isOpen}>
        <div
          ref={panelRef}
          id={panelId}
          tabIndex={-1}
          className="variables"
          role="region"
          aria-label={panelAriaLabel}
        >
          {renderFilteredVariableRows(
            taskColumns,
            `task-var-${task?.testId ?? index}`,
          )}
        </div>
      </Accordion.Content>
    </div>
  );
}

export default function Menu({
  dataset,
  data,
  variables,
  components,
  updateDataset,
  onVariableChange,
  writeMode,
  canCopy = false,
  onRequestCopy,
  copyModalOpen,
  onCopyModalClose,
  onConfirmCopy,
  shareWithTeamOnCopy,
  onShareWithTeamOnCopyChange,
  copyTitle = "",
  onCopyTitleChange,
  saving,
}) {
  const { t } = useTranslation("builder");
  const [isAddColumnOpen, setIsAddColumnOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState([]);
  const [variableSearch, setVariableSearch] = useState("");

  const dataOrigin = dataset?.dataOrigin;
  const isUploadDataset =
    dataOrigin === "UPLOADED" || dataOrigin === "SIMULATED";
  const isStudyDataset = dataOrigin === "STUDY" || dataOrigin === "TEMPLATE";

  const canMutateStructure =
    writeMode === "editable" || writeMode === "copyOnWrite";

  const userVariables = useMemo(
    () => variables.filter((column) => column.type === "user"),
    [variables],
  );

  const generalVariables = useMemo(
    () => variables.filter((column) => column.type === "general"),
    [variables],
  );

  const uploadedVariables = useMemo(
    () => (isUploadDataset ? generalVariables : []),
    [isUploadDataset, generalVariables],
  );

  const originalVariables = useMemo(
    () => (isStudyDataset ? generalVariables : []),
    [isStudyDataset, generalVariables],
  );

  const hasAnyTaskVariables = useMemo(
    () => variables.some((column) => column.type === "task"),
    [variables],
  );

  const tasksWithVariables = useMemo(
    () =>
      (components || []).filter((task) =>
        variables.some(
          (column) =>
            column.type === "task" && column.testId === task?.testId,
        ),
      ),
    [components, variables],
  );

  const showTaskAccordion =
    (components || []).length > 0 &&
    tasksWithVariables.length > 0;

  // Task columns with no task to group them under (a task since removed from
  // the study, or a dataset that lost its task list) are still listed.
  const ungroupedTaskVariables = useMemo(() => {
    const testIds = new Set(
      tasksWithVariables.map((task) => task?.testId).filter(Boolean),
    );
    return variables.filter(
      (column) => column.type === "task" && !testIds.has(column.testId),
    );
  }, [variables, tasksWithVariables]);

  useEffect(() => {
    setActiveIndex(tasksWithVariables.map((_, index) => index));
  }, [dataset?.id, tasksWithVariables.length]);

  const filterVariablesBySearch = (columns) => {
    const q = variableSearch.trim().toLowerCase();
    if (!q) return columns;
    return columns.filter((column) => {
      const display = String(column.displayName || "").toLowerCase();
      const field = String(column.field || "").toLowerCase();
      return display.includes(q) || field.includes(q);
    });
  };

  const hasActiveVariableSearch = variableSearch.trim().length > 0;

  const renderFilteredVariableRows = (sourceColumns, keyPrefix) => {
    const filtered = filterVariablesBySearch(sourceColumns);
    if (
      filtered.length === 0 &&
      sourceColumns.length > 0 &&
      hasActiveVariableSearch
    ) {
      return (
        <div className="variables-section__searchEmpty" role="status">
          {t(
            "dataJournal.datasetMenu.variablesSearch.noMatches",
            {},
            { default: "No variables match your search." },
          )}
        </div>
      );
    }
    return filtered.map((column, index) => (
      <Variable
        key={column.field || `${keyPrefix}-${index}`}
        column={column}
        onVariableChange={onVariableChange}
        variables={variables}
        allowRename={canMutateStructure}
      />
    ));
  };

  const handleClick = (e, titleProps) => {
    const { index } = titleProps;
    let newIndex;
    if (activeIndex.includes(index)) {
      newIndex = activeIndex.filter((i) => i !== index);
    } else {
      newIndex = [...activeIndex, index];
    }
    setActiveIndex(newIndex);
  };

  const hideAllColumns = () => {
    const updatedVariables = variables.map((variable) => ({
      ...variable,
      hide: true,
    }));
    updateDataset({ updatedVariables });
  };

  const showAllColumns = () => {
    const updatedVariables = variables.map((variable) => ({
      ...variable,
      hide: false,
    }));
    updateDataset({ updatedVariables });
  };

  const downloadData = () => {
    let userInput = prompt(
      t("dataJournal.datasetMenu.downloadPrompt", {}, {
        default:
          "Give a name to the CSV you're about to download\nNo need to add '.csv' we're taking care of that!",
      })
    );
    const name = `${userInput}_${moment().format()}`;
    if (userInput !== null) {
      const visibleColumns = variables
        .filter((variable) => !variable.hide)
        .map((variable) => variable.field);
      const visibleData = data.map((row) => {
        let visibleRow = {};
        visibleColumns.forEach((column) => {
          visibleRow[column] = row[column];
        });
        return visibleRow;
      });
      const csv = csvWithPlainNumbers({ fields: visibleColumns, data: visibleData });
      const blob = new Blob([csv], {
        type: "text/csv",
      });
      saveAs(blob, `${name}.csv`);
    }
  };

  const datasetTitle =
    dataset?.title ||
    t("dataJournal.datasetMenu.header.untitledDataset", {}, {
      default: "Untitled dataset",
    });

  const dataOriginLabel = t(
    "dataJournal.datasetMenu.meta.dataOrigin",
    { origin: dataset?.dataOrigin || "—" },
    { default: "Origin: {{origin}}" },
  );

  const lastUpdatedAt = getLastUpdatedDate(dataset);
  const lastUpdatedLabel = lastUpdatedAt
    ? t(
        "dataJournal.datasetMenu.meta.lastUpdated",
        { when: moment(lastUpdatedAt).fromNow() },
        { default: "Updated {{when}}" },
      )
    : t(
        "dataJournal.datasetMenu.meta.neverUpdated",
        {},
        { default: "Never updated" },
      );

  const collabCount = dataset?.collaborators?.length ?? 0;
  const sharedWithTooltip =
    collabCount > 0
      ? (dataset.collaborators || [])
          .map((c) => c?.username || c?.id)
          .filter(Boolean)
          .join(", ")
      : "";

  const readOnlyToolbarHint = t(
    "dataJournal.datasetMenu.readOnlyToolbarHint",
    {},
    {
      default:
        "Sign in to make your own copy of this dataset and edit it.",
    },
  );

  return (
    <div className="database">
      <DeleteConfirmModal
        open={copyModalOpen}
        title=""
        message={
          t("dataJournal.datasets.copyConfirm.unattachedMessage", {}, {
            default:
              "A copy of this dataset, including any changes you made, will be created. It is yours alone unless you share it with your team below. Next, you can add it to a journal.",
          })
        }
        confirmLabel={t("dataJournal.datasets.copyConfirm.confirm", {}, {
          default: "Save copy",
        })}
        confirmPrimary
        loading={saving}
        onClose={onCopyModalClose}
        onConfirm={onConfirmCopy}
        extraContent={
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label
            className="MH-Type-Label-Base"
            style={{ display: "flex", flexDirection: "column", gap: 6 }}
          >
            <span>
              {t("dataJournal.datasets.copyConfirm.nameLabel", {}, {
                default: "Name of your copy",
              })}
            </span>
            <input
              className="MH-Type-Body-Base"
              type="text"
              value={copyTitle}
              onChange={(e) => onCopyTitleChange?.(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 10px",
                borderRadius: "6px",
                border: "1px solid #cbd5e0",
              }}
            />
          </label>
          <label
            className="MH-Type-Label-Base"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 8,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={shareWithTeamOnCopy}
              onChange={(e) =>
                onShareWithTeamOnCopyChange(e.target.checked)
              }
            />
            <span>
              {t("dataJournal.datasets.sharing.shareWithTeamOnCopyLabel", {}, {
                default:
                  "Add the people working on this study and board as collaborators",
              })}
            </span>
          </label>
          </div>
        }
      />

      <div className="header">
        <img
          className="header-icon"
          src="/assets/icons/visualize/database.svg"
          alt={t("dataJournal.datasetMenu.alt.database", {}, {
            default: "Database",
          })}
        />
        <h3 className="header-title" title={datasetTitle}>
          {datasetTitle}
        </h3>
        <div className="metaStrip">
          <span>{dataOriginLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{lastUpdatedLabel}</span>
          {collabCount > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <Tooltip content={sharedWithTooltip} side="top">
                <span style={{ cursor: "default" }}>
                  {t(
                    "dataJournal.datasetMenu.meta.sharedWithCount",
                    { count: collabCount },
                    { default: "Shared: {{count}}" },
                  )}
                </span>
              </Tooltip>
            </>
          ) : null}
        </div>
      </div>

      <div className="toolbar">
        {canMutateStructure ? (
          <button
            type="button"
            className="toolbarChip toolbarChip--primary"
            onClick={() => setIsAddColumnOpen(true)}
          >
            <img
              src="/assets/icons/visualize/add_notes.svg"
              alt=""
              aria-hidden="true"
            />
            <span>
              {t("dataJournal.datasetMenu.actions.addColumn", {}, {
                default: "Add a column",
              })}
            </span>
          </button>
        ) : (
          <Tooltip content={readOnlyToolbarHint} side="top">
            <span style={{ display: "inline-flex" }}>
              <button
                type="button"
                className="toolbarChip toolbarChip--primary"
                disabled
                style={{ opacity: 0.55, cursor: "not-allowed" }}
              >
                <img
                  src="/assets/icons/visualize/add_notes.svg"
                  alt=""
                  aria-hidden="true"
                />
                <span>
                  {t("dataJournal.datasetMenu.actions.addColumn", {}, {
                    default: "Add a column",
                  })}
                </span>
              </button>
            </span>
          </Tooltip>
        )}
        <AddColumnModal
          open={isAddColumnOpen}
          onClose={() => setIsAddColumnOpen(false)}
          data={data}
          variables={variables}
          updateDataset={updateDataset}
        />
        {canCopy ? (
          <button
            type="button"
            className="toolbarChip"
            onClick={onRequestCopy}
          >
            <span>
              {t("dataJournal.datasetMenu.actions.makeCopy", {}, {
                default: "Make a copy",
              })}
            </span>
          </button>
        ) : null}
        <button
          type="button"
          className="toolbarChip"
          onClick={downloadData}
        >
          <img
            src="/assets/icons/download.svg"
            alt=""
            aria-hidden="true"
          />
          <span>
            {t("dataJournal.datasetMenu.actions.download", {}, {
              default: "Download",
            })}
          </span>
        </button>
        {canMutateStructure ? (
          <>
            <button
              type="button"
              className="toolbarChip"
              onClick={hideAllColumns}
            >
              <img
                src="/assets/icons/eye_close.svg"
                alt=""
                aria-hidden="true"
              />
              <span>
                {t("dataJournal.datasetMenu.actions.hideAllVariables", {}, {
                  default: "Hide all variables",
                })}
              </span>
            </button>
            <button
              type="button"
              className="toolbarChip"
              onClick={showAllColumns}
            >
              <img
                src="/assets/icons/eye_open.svg"
                alt=""
                aria-hidden="true"
              />
              <span>
                {t("dataJournal.datasetMenu.actions.showAllVariables", {}, {
                  default: "Show all variables",
                })}
              </span>
            </button>
          </>
        ) : null}
      </div>

      <div className="variables-global-search">
        <input
          id="dataset-menu-variables-search"
          type="search"
          className="variables-global-search__input"
          value={variableSearch}
          onChange={(e) => setVariableSearch(e.target.value)}
          placeholder={t(
            "dataJournal.datasetMenu.variablesSearch.placeholder",
            {},
            { default: "Search variables…" },
          )}
          aria-label={t(
            "dataJournal.datasetMenu.variablesSearch.ariaLabel",
            {},
            { default: "Search variables" },
          )}
        />
      </div>

      {isStudyDataset && originalVariables.length > 0 ? (
        <div className="variables-section">
          <div className="section-header">
            {t("dataJournal.datasetMenu.sections.originalVariables", {}, {
              default: "Original variables",
            })}
          </div>
          <div className="variables">
            {renderFilteredVariableRows(originalVariables, "original-var")}
          </div>
        </div>
      ) : null}

      {showTaskAccordion ? (
        <div className="variables-section variables-section--taskAccordion">
          <div className="section-header">
            {t("dataJournal.datasetMenu.sections.taskVariables", {}, {
              default: "Task Variables",
            })}
          </div>
          <Accordion exclusive={false} fluid>
            {tasksWithVariables.map((task, index) => (
              <TaskAccordionItem
                key={task?.testId ?? index}
                task={task}
                index={index}
                isOpen={activeIndex.includes(index)}
                handleClick={handleClick}
                variables={variables}
                renderFilteredVariableRows={renderFilteredVariableRows}
                t={t}
              />
            ))}
          </Accordion>
        </div>
      ) : null}

      {ungroupedTaskVariables.length > 0 ? (
        <div className="variables-section">
          <div className="section-header">
            {showTaskAccordion
              ? t("dataJournal.datasetMenu.sections.otherTaskVariables", {}, {
                  default: "Other task variables",
                })
              : t("dataJournal.datasetMenu.sections.taskVariables", {}, {
                  default: "Task Variables",
                })}
          </div>
          <div className="variables">
            {renderFilteredVariableRows(ungroupedTaskVariables, "task-var")}
          </div>
        </div>
      ) : null}

      {isUploadDataset && uploadedVariables.length > 0 ? (
        <div className="variables-section">
          <div className="section-header">
            {t("dataJournal.datasetMenu.sections.uploadedVariables", {}, {
              default: "Uploaded variables",
            })}
          </div>
          <div className="variables">
            {renderFilteredVariableRows(uploadedVariables, "uploaded-var")}
          </div>
        </div>
      ) : null}

      {userVariables.length > 0 ? (
        <div className="variables-section">
          <div className="section-header">
            {t("dataJournal.datasetMenu.sections.userVariables", {}, {
              default: "User variables",
            })}
          </div>
          <div className="variables">
            {renderFilteredVariableRows(userVariables, "user-var")}
          </div>
        </div>
      ) : null}
    </div>
  );
}
