import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useMutation } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import {
  buildJournalAttachSectionsWhere,
  canAttachDatasourceToJournal,
} from "../../../../../lib/dataJournalDatasources";
import { getLastUpdatedDate } from "../../../../../lib/dataJournalTimestamps";
import { usePagedDatasources } from "../Hooks/usePagedDatasources";
import Button from "../../../../DesignSystem/Button";
import Input from "../../../../DesignSystem/Input";
import { UPDATE_VIZPART } from "../../../../Mutations/VizPart";
import { GET_DATA_JOURNALS } from "../../../../Queries/DataArea";
import { GET_DATA_JOURNAL } from "../../../../Queries/DataJournal";

import { useDataJournal } from "../Context/DataJournalContext"; // Adjust path

import Tooltip from "../../../../DesignSystem/Tooltip";
import {
  StyledModalOverlay,
  StyledModalContent,
  StyledModalHeader,
  StyledModalBody,
  StyledModalFooter,
  StyledModalClose,
  StyledModalButton,
  StyledDataSourceList,
  StyledDataSourceOption,
  StyledSection,
} from "../styles/StyledDataSourceModal"; // Adjust if moved

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Picks the datasets attached to a journal part. Sections, in order: the ones
 * already attached, the journal board's (its study or project board, or made
 * by the students on it), the user's own, then everything else they may read
 * (collapsed, searchable). Each section loads its own pages.
 */
export default function DataSourceModal({ isOpen, onClose, journal }) {
  const { t } = useTranslation("builder");
  const { projectId, studyId, user } = useDataJournal();
  const [selectedDatasources, setSelectedDatasources] = useState(
    () => journal?.datasources?.map((ds) => ds.id) || []
  );
  const [othersOpen, setOthersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const journalDatasourceIdsKey = useMemo(() => {
    const list = journal?.datasources || [];
    return [...list]
      .map((d) => d.id)
      .sort()
      .join("|");
  }, [journal?.datasources]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDatasources((journal?.datasources || []).map((ds) => ds.id));
  }, [isOpen, journal?.id, journalDatasourceIdsKey]);

  useEffect(() => {
    if (isOpen) return;
    setOthersOpen(false);
    setSearch("");
    setDebouncedSearch("");
  }, [isOpen]);

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSearch(search),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [search]);

  const attached = journal?.datasources || [];

  const sectionsWhere = useMemo(
    () =>
      buildJournalAttachSectionsWhere({
        projectId,
        studyId,
        userId: user?.id,
        attachedIds: journalDatasourceIdsKey
          ? journalDatasourceIdsKey.split("|")
          : [],
        search: debouncedSearch,
      }),
    [projectId, studyId, user?.id, journalDatasourceIdsKey, debouncedSearch],
  );

  const refetchQueriesWhere = useMemo(
    () =>
      projectId && studyId
        ? {
            OR: [
              { project: { id: { equals: projectId } } },
              { study: { id: { equals: studyId } } },
            ],
          }
        : projectId
          ? { project: { id: { equals: projectId } } }
          : studyId
            ? { study: { id: { equals: studyId } } }
            : null,
    [projectId, studyId],
  );

  // Only while open: the modal is mounted on every journal page.
  const board = usePagedDatasources({
    where: sectionsWhere.board ?? {},
    skip: !isOpen || !sectionsWhere.board,
  });
  const mine = usePagedDatasources({
    where: sectionsWhere.mine ?? {},
    skip: !isOpen || !sectionsWhere.mine,
  });
  const others = usePagedDatasources({
    where: sectionsWhere.others,
    skip: !isOpen || !othersOpen,
  });

  const [updateVizPart, { loading: updateLoading }] = useMutation(UPDATE_VIZPART);

  const attachDisabledHint = t(
    "dataJournal.sideNav.dataSourceModal.attachDisabledNotOwner",
    {},
    {
      default:
        "You can only attach datasets you own or may edit as a collaborator. The teaching team may also attach this board's datasets.",
    },
  );

  // Class staff and admins (the journal's teaching team) may attach the
  // board's datasets too, the students' included.
  const isTeachingTeam = !!journal?.canManageCollaborators;
  const boardIds = useMemo(
    () => new Set(board.datasources.map((ds) => ds.id)),
    [board.datasources],
  );
  const canAttach = (datasource) =>
    canAttachDatasourceToJournal(datasource, user?.id, {
      teachingTeamOnBoard: isTeachingTeam && boardIds.has(datasource.id),
    });

  const handleToggleDatasource = (datasourceId, datasource, event) => {
    const already = selectedDatasources.includes(datasourceId);
    if (!canAttach(datasource) && !already) return;
    if (event.target.type !== "checkbox") {
      setSelectedDatasources((prev) =>
        prev.includes(datasourceId)
          ? prev.filter((id) => id !== datasourceId)
          : [...prev, datasourceId]
      );
    }
  };

  const handleCheckboxChange = (datasourceId, datasource, event) => {
    event.stopPropagation();
    const already = selectedDatasources.includes(datasourceId);
    if (!canAttach(datasource) && !already) return;
    setSelectedDatasources((prev) =>
      prev.includes(datasourceId)
        ? prev.filter((id) => id !== datasourceId)
        : [...prev, datasourceId]
    );
  };

  const handleSave = async () => {
    try {
      const refetchQueries = [
        {
          query: GET_DATA_JOURNALS,
          variables: { where: refetchQueriesWhere },
        },
      ];
      if (journal?.id) {
        refetchQueries.push({
          query: GET_DATA_JOURNAL,
          variables: { id: journal.id },
        });
      }
      await updateVizPart({
        variables: {
          id: journal.id,
          input: {
            datasources: {
              set: selectedDatasources.map((id) => ({ id })),
            },
          },
        },
        refetchQueries,
        awaitRefetchQueries: true,
      });
      // The sections' filters leave out attached datasets, so they reload
      // on their own once the journal comes back with its new list.
      onClose();
    } catch (err) {
      console.error("Error updating journal:", err);
    }
  };

  const renderRow = (datasource) => {
    const isSelected = selectedDatasources.includes(datasource.id);
    const authorName =
      datasource.author?.username ||
      t("dataJournal.sideNav.dataSourceModal.unknownAuthor", {}, {
        default: "Unknown",
      });
    const originKey = datasource.dataOrigin
      ? `dataJournal.sideNav.dataOrigin.${datasource.dataOrigin}`
      : null;
    const originLabel = originKey
      ? t(originKey, {}, { default: datasource.dataOrigin })
      : datasource.dataOrigin;
    const lastUpdatedAt = getLastUpdatedDate(datasource);
    const formattedDate = lastUpdatedAt
      ? lastUpdatedAt.toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : null;

    const attachOk = canAttach(datasource);
    const row = (
      <StyledDataSourceOption
        key={datasource.id}
        className={isSelected ? "selected" : ""}
        style={!attachOk ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
        onClick={(event) =>
          handleToggleDatasource(datasource.id, datasource, event)
        }
      >
        <input
          type="checkbox"
          checked={isSelected}
          disabled={!attachOk && !isSelected}
          onChange={(event) =>
            handleCheckboxChange(datasource.id, datasource, event)
          }
        />
        <div className="datasource-details">
          <div className="datasource-title">
            {datasource.title ||
              t("dataJournal.sideNav.dataSourceModal.untitledDataset", {}, {
                default: "Untitled dataset",
              })}
          </div>
          <div className="datasource-meta">
            <span className="origin-badge">{originLabel}</span>
            <span className="author">
              {t(
                "dataJournal.sideNav.dataSourceModal.byAuthor",
                { author: authorName },
                { default: "by {{author}}" },
              )}
            </span>
            <span className="updated">
              {formattedDate
                ? t(
                    "dataJournal.sideNav.dataSourceModal.lastUpdated",
                    { date: formattedDate },
                    { default: "• Last updated {{date}}" },
                  )
                : `• ${t(
                    "dataJournal.sideNav.dataSourceModal.neverUpdated",
                    {},
                    { default: "Never" },
                  )}`}
            </span>
          </div>
        </div>
      </StyledDataSourceOption>
    );
    if (!attachOk && !isSelected) {
      return (
        <Tooltip key={datasource.id} content={attachDisabledHint} side="top">
          <span style={{ display: "block" }}>{row}</span>
        </Tooltip>
      );
    }
    return row;
  };

  if (!isOpen) return null;
  if (typeof document === "undefined") return null;

  const modalTree = (
    <StyledModalOverlay
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <StyledModalContent
        onClick={(e) => e.stopPropagation()}
        onFocus={(e) => e.stopPropagation()}
      >
        <StyledModalHeader>
          <h2>
            {t("dataJournal.sideNav.dataSourceModal.title", {}, {
              default: "Select data sources",
            })}
          </h2>
          <StyledModalClose
            type="button"
            aria-label={t("dataJournal.sideNav.dataSourceModal.closeModal", {}, {
              default: "Close",
            })}
            onClick={onClose}
          >
            &times;
          </StyledModalClose>
        </StyledModalHeader>
        <StyledModalBody>
          <DatasourceSection
            title={t("dataJournal.sideNav.dataSourceModal.sectionAttached", {}, {
              default: "Attached to this journal",
            })}
            emptyText={t(
              "dataJournal.sideNav.dataSourceModal.sectionAttachedEmpty",
              {},
              { default: "No datasets attached yet." },
            )}
            datasources={attached}
            renderRow={renderRow}
            t={t}
          />
          {sectionsWhere.board ? (
            <DatasourceSection
              title={t("dataJournal.sideNav.dataSourceModal.sectionBoard", {}, {
                default: "This board",
              })}
              hint={t(
                "dataJournal.sideNav.dataSourceModal.sectionBoardHint",
                {},
                { default: "On this board, or made by the students on it" },
              )}
              emptyText={t(
                "dataJournal.sideNav.dataSourceModal.sectionBoardEmpty",
                {},
                { default: "No other datasets on this board." },
              )}
              paged={board}
              renderRow={renderRow}
              t={t}
            />
          ) : null}
          {sectionsWhere.mine ? (
            <DatasourceSection
              title={t("dataJournal.sideNav.dataSourceModal.sectionMine", {}, {
                default: "My datasets",
              })}
              emptyText={t(
                "dataJournal.sideNav.dataSourceModal.sectionMineEmpty",
                {},
                { default: "No other datasets of yours." },
              )}
              paged={mine}
              renderRow={renderRow}
              t={t}
            />
          ) : null}
          <StyledSection>
            <button
              type="button"
              className="section-toggle"
              aria-expanded={othersOpen}
              onClick={() => setOthersOpen((open) => !open)}
            >
              <span aria-hidden="true">{othersOpen ? "\u25BE" : "\u25B8"}</span>
              {t("dataJournal.sideNav.dataSourceModal.sectionOthers", {}, {
                default: "Everything else you can see",
              })}
              {othersOpen && !others.loading && !others.error ? (
                <span className="section-count">{others.totalCount}</span>
              ) : null}
            </button>
            {othersOpen ? (
              <>
                <p className="section-hint">
                  {t(
                    "dataJournal.sideNav.dataSourceModal.sectionOthersHint",
                    {},
                    {
                      default:
                        "Shared with your classes, public, or from other boards you work on",
                    },
                  )}
                </p>
                <Input
                  value={search}
                  onChange={setSearch}
                  placeholder={t(
                    "dataJournal.sideNav.dataSourceModal.searchPlaceholder",
                    {},
                    { default: "Search by title" },
                  )}
                  aria-label={t(
                    "dataJournal.sideNav.dataSourceModal.searchPlaceholder",
                    {},
                    { default: "Search by title" },
                  )}
                  wrapperStyle={{ marginBottom: 12 }}
                />
                <DatasourceSection
                  bare
                  emptyText={t(
                    "dataJournal.sideNav.dataSourceModal.noDatasets",
                    {},
                    { default: "No datasets found" },
                  )}
                  paged={others}
                  renderRow={renderRow}
                  t={t}
                />
              </>
            ) : null}
          </StyledSection>
        </StyledModalBody>
        <StyledModalFooter>
          <StyledModalButton className="cancel" onClick={onClose}>
            {t("dataJournal.sideNav.dataSourceModal.cancel", {}, {
              default: "Cancel",
            })}
          </StyledModalButton>
          <StyledModalButton
            className="save"
            onClick={handleSave}
            disabled={updateLoading}
          >
            {updateLoading
              ? t("dataJournal.sideNav.dataSourceModal.saving", {}, {
                  default: "Saving...",
                })
              : t("dataJournal.sideNav.dataSourceModal.save", {}, {
                  default: "Save",
                })}
          </StyledModalButton>
        </StyledModalFooter>
      </StyledModalContent>
    </StyledModalOverlay>
  );

  return createPortal(modalTree, document.body);
}

/**
 * One titled group of datasets in the attach window: a fixed list
 * (`datasources`) or one loaded a page at a time (`paged`, from
 * usePagedDatasources). `bare` drops the frame, for a section that sits
 * inside a collapsible one.
 */
function DatasourceSection({
  title,
  hint,
  emptyText,
  datasources: fixed,
  paged,
  renderRow,
  bare = false,
  t,
}) {
  const rows = paged ? paged.datasources : fixed || [];
  const loading = paged?.loading;
  const error = paged?.error;
  const total = paged ? paged.totalCount : rows.length;

  const content = (
    <>
      {title ? (
        <h3 className="section-title">
          {title}
          {!loading && !error ? (
            <span className="section-count">{total}</span>
          ) : null}
        </h3>
      ) : null}
      {hint ? <p className="section-hint">{hint}</p> : null}
      {loading ? (
        <p className="section-empty">
          {t("dataJournal.sideNav.dataSourceModal.loading", {}, {
            default: "Loading datasets...",
          })}
        </p>
      ) : null}
      {error ? (
        <p className="section-empty">
          {t(
            "dataJournal.sideNav.dataSourceModal.error",
            { message: error.message },
            { default: "Error: {{message}}" },
          )}
        </p>
      ) : null}
      {!loading && !error && rows.length === 0 ? (
        <p className="section-empty">{emptyText}</p>
      ) : null}
      {!loading && !error && rows.length > 0 ? (
        <StyledDataSourceList>{rows.map(renderRow)}</StyledDataSourceList>
      ) : null}
      {!loading && !error && paged?.hasMore ? (
        <div className="section-more">
          <span>
            {t(
              "dataJournal.datasets.showingCount",
              { shown: rows.length, total },
              { default: "Showing {{shown}} of {{total}} datasets" },
            )}
          </span>
          <Button
            variant="outline"
            onClick={paged.loadMore}
            disabled={paged.loadingMore}
          >
            {paged.loadingMore
              ? t("dataJournal.datasets.loadingMore", {}, {
                  default: "Loading…",
                })
              : t("dataJournal.datasets.showMore", {}, {
                  default: "Show more",
                })}
          </Button>
        </div>
      ) : null}
    </>
  );

  return bare ? content : <StyledSection>{content}</StyledSection>;
}
