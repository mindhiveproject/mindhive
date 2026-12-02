// components/DataJournal/SideNav/Journal.js
import { useState } from "react";
import { createPortal } from "react-dom";
import { useMutation } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";
import { useRouter } from "next/router";

import Chip from "../../../../DesignSystem/Chip";
import DropdownMenu from "../../../../DesignSystem/DropdownMenu";
import IconButton from "../../../../DesignSystem/IconButton";
import Tooltip from "../../../../DesignSystem/Tooltip";

import { useDataJournal } from "../Context/DataJournalContext";
import { getLastUpdatedDate } from "../../../../../lib/dataJournalTimestamps";

import WorkspaceNavigation from "./Workspace";
import DataSourceModal from "./DataSourceModal";
import AddWorkspace from "./AddWorkspace";
import AddComponentButton from "./AddComponentButton";
import EditJournal from "../Helpers/EditJournal";
import { useDeleteJournal } from "../Helpers/DeleteJournal";
import { UPDATE_VIZPART } from "../../../../Mutations/VizPart";
import {
  StyledModalBody,
  StyledModalButton,
  StyledModalContent,
  StyledModalFooter,
  StyledModalHeader,
  StyledModalOverlay,
} from "../styles/StyledDataSourceModal";

export default function JournalNavigation({
  journal,
  selectedJournal,
  isJournalSelected,
  selectJournalById,
  workspaces,
  selectedWorkspace,
  selectWorkspaceById,
}) {
  const { t } = useTranslation("builder");
  const { t: tCommon } = useTranslation("common");
  const router = useRouter();
  const { user, projectId, studyId } = useDataJournal();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const { runDeleteJournal, deleting } = useDeleteJournal({
    projectId,
    studyId,
    part: journal,
    t,
  });

  // Private journals: only the author and the class's teaching team see them.
  // The author or that staff switch it here (canChangePrivacy, from the
  // server); journals with no recorded author can't be made private.
  const isPrivate = !!journal?.isPrivate;
  // Staff (and anyone else allowed in) see whose private journal it is.
  const authorName = journal?.author?.username || "";
  const showAuthor =
    isPrivate && !!authorName && journal?.author?.id !== user?.id;
  const canTogglePrivacy =
    !!journal?.canChangePrivacy && (isPrivate || !!journal?.author?.id);
  const [updatePart, { loading: privacySaving }] = useMutation(UPDATE_VIZPART);
  const togglePrivacy = () => {
    if (!journal?.id || privacySaving) return;
    updatePart({
      variables: { id: journal.id, input: { isPrivate: !isPrivate } },
    }).catch(() => {});
  };

  const handleOpenModal = () => setIsModalOpen(true);
  const handleCloseModal = () => setIsModalOpen(false);

  const locale = router.locale || "en-us";
  const parsedAt = getLastUpdatedDate(journal);
  let formattedDate = "";
  if (parsedAt) {
    const opts = { dateStyle: "medium", timeStyle: "short" };
    try {
      formattedDate = new Intl.DateTimeFormat(locale, opts).format(parsedAt);
    } catch {
      formattedDate = new Intl.DateTimeFormat("en-US", opts).format(parsedAt);
    }
  }

  const descriptionText =
    typeof journal?.description === "string" ? journal.description.trim() : "";

  const descriptionBlockStyle = {
    color: "#333",
    marginBottom: formattedDate ? 8 : 0,
    maxHeight: 96,
    overflow: "auto",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  };

  const lastUpdatedBlockStyle = {
    color: "#6a6a6a",
  };

  const panelHeader =
    descriptionText || formattedDate ? (
      <>
        {descriptionText ? (
          <div
            className="MH-Type-Body-Base"
            style={{
              color: "#6A6A6A",
              marginBottom: formattedDate ? 8 : 0,
              maxHeight: 96,
              overflow: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
              {descriptionText}
          </div>
        ) : null}
        {formattedDate ? (
          <div className="MH-Type-Body-Base" style={lastUpdatedBlockStyle}>
            {t(
              "dataJournal.sideNav.lastUpdatedAt",
              { date: formattedDate },
              { default: "Last updated: {{date}}" },
            )}
          </div>
        ) : null}
      </>
    ) : null;

  const menuItems = [
    {
      key: "edit",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img src="/assets/icons/visualize/edit.svg" alt="" width={18} height={18} />
          {t("dataJournal.sideNav.editJournal", {}, { default: "Edit" })}
        </span>
      ),
      onClick: () => setEditOpen(true),
    },
    {
      key: "manageDatasets",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img src="/assets/icons/visualize/database.svg" alt="" width={18} height={18} />
          {t("dataJournal.sideNav.manageDatasets", {}, { default: "Manage datasets" })}
        </span>
      ),
      onClick: () => handleOpenModal(),
    },
    ...(canTogglePrivacy
      ? [
          {
            key: "privacy",
            label: (
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <img
                  src={
                    isPrivate
                      ? "/assets/icons/share.svg"
                      : "/assets/icons/eye_close.svg"
                  }
                  alt=""
                  width={18}
                  height={18}
                />
                {isPrivate
                  ? t("dataJournal.sideNav.shareWithTeam", {}, {
                      default: "Share with my team",
                    })
                  : t("dataJournal.sideNav.makePrivate", {}, {
                      default: "Make private",
                    })}
              </span>
            ),
            onClick: togglePrivacy,
          },
        ]
      : []),
    {
      key: "delete",
      label: t("dataJournal.sideNav.deleteJournal", {}, { default: "Delete" }),
      danger: true,
      onClick: () => {
        setDeleteError(null);
        setDeleteConfirmOpen(true);
      },
    },
  ];

  const titleText = journal?.title || "";
  const titleButton = (
    <button
      type="button"
      className={`journalTitleButton ${isJournalSelected ? "selectedTitle" : "title"}`}
      onClick={() => selectJournalById({ id: journal?.id })}
    >
      {titleText}
    </button>
  );

  const datasetCount = journal?.datasources?.length ?? 0;
  const datasetsChipLabel =
    datasetCount === 0
      ? t("dataJournal.sideNav.datasetsChip.none", {}, { default: "No datasets linked" })
      : datasetCount === 1
        ? t("dataJournal.sideNav.datasetsChip.one", {}, { default: "1 dataset linked" })
        : t(
            "dataJournal.sideNav.datasetsChip.many",
            { count: datasetCount },
            { default: "{{count}} datasets linked" },
          );

  const datasetsChipStyle = {
    fontSize: "12px",
    lineHeight: "16px",
    height: "28px",
    paddingLeft: "10px",
    paddingRight: "10px",
    paddingTop: "4px",
    paddingBottom: "4px",
    ...(!isJournalSelected ? 
      { color: "#A1A1A1", backgroundColor: "#FFFFFF", fontWeight: 400, border: "none"}
       : 
      { color: "#6A6A6A", backgroundColor: "#FFFFFF", fontWeight: 700, border: "1px solid #E6E6E6"}),
 
  };

  const titleWithTooltip = (
    <Tooltip
      content={titleText}
      side="right"
      delayMs={900}
      className="DesignSystem-Tooltip-trigger--fill"
    >
      {titleButton}
    </Tooltip>
  );

  return (
    <>
      <div
        className={`journal${isJournalSelected ? " journal--selected" : ""}`}
        onClick={() => selectJournalById({ id: journal?.id })}
      >
        <div className="titleHeader">
          {titleWithTooltip}
          <div onClick={(e) => e.stopPropagation()}>
            <DropdownMenu
              portal
              ariaLabel={t(
                "dataJournal.sideNav.journalMore",
                {},
                { default: "Journal options" },
              )}
              renderTrigger={({ onClick, open, ariaLabel }) => (
                <IconButton
                  variant="subtle"
                  icon={<img src="/assets/dataviz/three-dots.svg" alt="" />}
                  ariaLabel={ariaLabel}
                  aria-expanded={open}
                  aria-haspopup="menu"
                  onClick={onClick}
                  style={{
                    opacity: isJournalSelected ? 1 : 0.3,
                  }}
                />
              )}
              panelHeader={panelHeader}
              items={menuItems}
            />
          </div>
        </div>

        <div className="dataSourceRow">
          <div className="dataSourceChips">
            {isPrivate ? (
              <Tooltip
                content={
                  showAuthor
                    ? t(
                        "dataJournal.sideNav.privateChipTooltipAuthor",
                        { name: authorName },
                        {
                          default:
                            "{{name}} made this journal private. Only they and the teaching team can see it.",
                        },
                      )
                    : t("dataJournal.sideNav.privateChipTooltip", {}, {
                        default:
                          "Only its author and the teaching team can see this journal.",
                      })
                }
                side="right"
              >
                <Chip
                  variant="static"
                  label={
                    showAuthor
                      ? t(
                          "dataJournal.sideNav.privateChipAuthor",
                          { name: authorName },
                          { default: "Private · {{name}}" },
                        )
                      : t("dataJournal.sideNav.privateChip", {}, {
                          default: "Private",
                        })
                  }
                  style={datasetsChipStyle}
                />
              </Tooltip>
            ) : null}
            <Chip
              label={datasetsChipLabel}
              selected={isJournalSelected}
              onClick={(e) => {
                e.stopPropagation();
                handleOpenModal();
              }}
              disabled={!isJournalSelected}
              style={datasetsChipStyle}
              ariaLabel={t("dataJournal.sideNav.datasetsChip.ariaOpenPicker", {}, {
                default: "Choose datasets linked to this journal",
              })}
            />
          </div>
        </div>

        {isJournalSelected && (
          <>
            <div className="addActionsRow" onClick={(e) => e.stopPropagation()}>
              <AddWorkspace journalId={journal?.id} />
              <AddComponentButton
                disabled={!selectedWorkspace?.id}
                side="right"
                align="start"
              />
            </div>

            <div className="workspaces">
              {workspaces.map((workspace) => (
                <WorkspaceNavigation
                  key={workspace.id}
                  journal={journal}
                  workspace={workspace}
                  isWorkspaceSelected={workspace?.id === selectedWorkspace?.id}
                  selectedWorkspace={selectedWorkspace}
                  selectWorkspaceById={selectWorkspaceById}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <EditJournal
        user={user}
        projectId={projectId}
        studyId={studyId}
        part={journal}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <DataSourceModal isOpen={isModalOpen} onClose={handleCloseModal} journal={journal} />

      {deleteConfirmOpen && typeof document !== "undefined"
        ? createPortal(
            <StyledModalOverlay
              style={{ zIndex: 20050 }}
              onClick={(e) => {
                if (e.target === e.currentTarget && !deleting) setDeleteConfirmOpen(false);
              }}
            >
              <StyledModalContent
                style={{ maxWidth: 440, width: "90%" }}
                onClick={(e) => e.stopPropagation()}
                onFocus={(e) => e.stopPropagation()}
              >
                <StyledModalHeader>
                  <h2 style={{ margin: 0 }}>
                    {t("dataJournal.sideNav.deleteJournalModalTitle", {}, {
                      default: "Delete journal",
                    })}
                  </h2>
                </StyledModalHeader>
                <StyledModalBody>
                  <p
                    className="MH-Type-Body-Base"
                    style={{
                      margin: 0,
                      color: "#333",
                    }}
                  >
                    {t("dataJournal.sideNav.deleteJournalConfirm", {}, {
                      default:
                        "Are you sure you want to delete this journal? All workspaces and components in this journal will be deleted as well.",
                    })}
                  </p>
                  {deleteError ? (
                    <p
                      role="alert"
                      className="MH-Type-Body-Base"
                      style={{
                        marginTop: 12,
                        marginBottom: 0,
                        color: "#c62828",
                      }}
                    >
                      {deleteError}
                    </p>
                  ) : null}
                </StyledModalBody>
                <StyledModalFooter>
                  <StyledModalButton
                    type="button"
                    className="cancel"
                    disabled={deleting}
                    onClick={() => {
                      if (!deleting) setDeleteConfirmOpen(false);
                    }}
                  >
                    {tCommon("cancel", {}, { default: "Cancel" })}
                  </StyledModalButton>
                  <StyledModalButton
                    type="button"
                    className="MH-Type-Label-Base"
                    disabled={deleting}
                    style={{
                      marginLeft: 8,
                      padding: "8px 16px",
                      border: "none",
                      borderRadius: 6,
                      cursor: deleting ? "not-allowed" : "pointer",
                      background: "#c62828",
                      color: "#fff",
                    }}
                    onClick={async () => {
                      setDeleteError(null);
                      const result = await runDeleteJournal();
                      if (result.ok) {
                        setDeleteConfirmOpen(false);
                      } else if (result.message) {
                        setDeleteError(result.message);
                      }
                    }}
                  >
                    {t("dataJournal.sideNav.deleteJournal", {}, { default: "Delete" })}
                  </StyledModalButton>
                </StyledModalFooter>
              </StyledModalContent>
            </StyledModalOverlay>,
            document.body,
          )
        : null}
    </>
  );
}
