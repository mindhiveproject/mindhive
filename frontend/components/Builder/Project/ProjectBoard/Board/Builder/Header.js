import { UPDATE_PROJECT_BOARD, UPDATE_PROPOSAL_BOARD } from "../../../../../Mutations/Proposal";

import { OVERVIEW_PROPOSAL_BOARD_QUERY } from "../../../../../Queries/Proposal";

import { useMutation, useApolloClient, useQuery } from "@apollo/client";

import useForm from "../../../../../../lib/useForm";

import useTranslation from "next-translate/useTranslation";

import exportPDF from "../PDF/exportPDF";

import Button from "../../../../../DesignSystem/Button";
import ButtonGroup from "../../../../../DesignSystem/ButtonGroup";
import Chip from "../../../../../DesignSystem/Chip";
import IconButton from "../../../../../DesignSystem/IconButton";
import Tooltip from "../../../../../DesignSystem/Tooltip";
import MainProjectChip from "./MainProjectChip";
import { AddIcon, LinkIcon, LinkOffIcon, PencilIcon } from "../../../../../DesignSystem/Icons";
import AddCollaboratorModal from "./AddCollaboratorModal";
import {
  BOARD_FOR_LINKS,
  STUDY_BOARD_LINKS_REFETCH,
} from "../../../../shared/StudyBoardLinks/queries";
import {
  canManagePeople,
  facepilePeople,
  peopleClassIds,
} from "../../../../../../lib/studyBoardLinks";

import { useRef, useState } from "react";
import { useRouter } from "next/router";

import { isClassTemplateBoard } from "../../../../../Utils/proposalBoard";

// Inlined so it inherits the Button label color via currentColor (the imported
// SVG asset is hard-coded black and can't follow the text-button styling).
const DownloadIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="M12 16L7 11L8.4 9.55L11 12.15V4H13V12.15L15.6 9.55L17 11L12 16ZM6 20C5.45 20 4.97917 19.8042 4.5875 19.4125C4.19583 19.0208 4 18.55 4 18V15H6V18H18V15H20V18C20 18.55 19.8042 19.0208 19.4125 19.4125C19.0208 19.8042 18.55 20 18 20H6Z"
      fill="currentColor"
    />
  </svg>
);

const ListViewIcon = (
  <svg width="18" height="18" viewBox="0 0 25 25" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="M18.75 10.4166L17.2812 8.93748L10.4167 15.8021L7.71875 13.1146L6.25 14.5833L10.4167 18.75L18.75 10.4166ZM19.7917 4.16665H15.4375C15 2.95831 13.8542 2.08331 12.5 2.08331C11.1458 2.08331 10 2.95831 9.5625 4.16665H5.20833C5.0625 4.16665 4.92708 4.17706 4.79167 4.20831C4.38542 4.29165 4.02083 4.49998 3.73958 4.78123C3.55208 4.96873 3.39583 5.1979 3.29167 5.4479C3.1875 5.68748 3.125 5.95831 3.125 6.24998V20.8333C3.125 21.1146 3.1875 21.3958 3.29167 21.6458C3.39583 21.8958 3.55208 22.1146 3.73958 22.3125C4.02083 22.5937 4.38542 22.8021 4.79167 22.8854C4.92708 22.9062 5.0625 22.9166 5.20833 22.9166H19.7917C20.9375 22.9166 21.875 21.9791 21.875 20.8333V6.24998C21.875 5.10415 20.9375 4.16665 19.7917 4.16665ZM12.5 3.90623C12.9271 3.90623 13.2812 4.2604 13.2812 4.68748C13.2812 5.11456 12.9271 5.46873 12.5 5.46873C12.0729 5.46873 11.7188 5.11456 11.7188 4.68748C11.7188 4.2604 12.0729 3.90623 12.5 3.90623ZM19.7917 20.8333H5.20833V6.24998H19.7917V20.8333Z"
      fill="currentColor"
    />
  </svg>
);

const NEUTRAL_LABEL_COLOR = "var(--MH-Theme-Neutrals-Black, #171717)";
const STUDY_LINK_ICON = { width: 20, height: 20 };

export default function ProposalHeader({
  user,
  proposal,
  proposalBuildMode,
  refetchQueries,
  isPDF,
  setIsPDF,
  hasUnsavedChangesInPDFView = false,
  selectedStatuses = [],
  selectedReviewSteps = [],
  selectedAssignedUsers = [],
}) {
  const { t } = useTranslation("builder");
  const router = useRouter();
  const client = useApolloClient();
  const titleInputRef = useRef(null);
  const isLinked = !!proposal?.study?.id;
  const proposalId = proposal?.id;
  const [isTitleEditing, setIsTitleEditing] = useState(false);
  const [showPeopleModal, setShowPeopleModal] = useState(false);

  // The board's people, from the same query and helper as the builder's
  // PeopleButton, so the chips follow edits made in the Links panel.
  const { data: boardPeopleData } = useQuery(BOARD_FOR_LINKS, {
    variables: { boardId: proposalId },
    skip: !proposalId,
  });
  const linksBoard = boardPeopleData?.proposalBoard;
  const boardPeople = facepilePeople({ board: linksBoard });
  const canManageBoardPeople =
    !!linksBoard && canManagePeople({ kind: "board", object: linksBoard, user });

  // Same save as the Links panel's board collaborators.
  const [updateBoardPeople] = useMutation(UPDATE_PROJECT_BOARD);
  const saveBoardPeople = ({ connect, disconnect }) =>
    updateBoardPeople({
      variables: { id: proposalId, input: { collaborators: { connect, disconnect } } },
      refetchQueries: [...STUDY_BOARD_LINKS_REFETCH, ...(refetchQueries || [])],
      awaitRefetchQueries: true,
    });

  // save and edit the study information
  const { inputs, handleChange, toggleBoolean, toggleSettingsBoolean } =
    useForm({
      ...proposal,
    });

  const [updateProposal, { loading }] = useMutation(UPDATE_PROPOSAL_BOARD, {
    variables: {
      id: proposal?.id,
      ...inputs,
    },
    refetchQueries: [
      { query: OVERVIEW_PROPOSAL_BOARD_QUERY, variables: { id: proposal?.id } },
      ...refetchQueries,
    ],
  });

  // Saves the title when the field loses focus (Enter blurs; Escape cancels).
  const titleCancelledRef = useRef(false);
  const saveTitle = async () => {
    const original = proposal?.title || "";
    const next = (inputs.title || "").trim();
    if (titleCancelledRef.current || !next || next === original) {
      titleCancelledRef.current = false;
      handleChange({ target: { name: "title", value: original } });
      setIsTitleEditing(false);
      return;
    }
    setIsTitleEditing(false);
    try {
      await updateProposal({
        variables: { id: proposal?.id, ...inputs, title: next },
      });
    } catch (err) {
      handleChange({ target: { name: "title", value: original } });
      alert(err?.message);
    }
  };

  const handleEditIconClick = () => {
    if (proposalBuildMode && titleInputRef.current) {
      titleInputRef.current.focus();
    } else if (!proposalBuildMode) {
      setIsTitleEditing(true);
    }
  };

  const handleDownload = () => {
    if (proposalId && client) {
      exportPDF(
        proposalId,
        client,
        t,
        selectedStatuses,
        selectedReviewSteps,
        selectedAssignedUsers,
        router.locale
      );
    }
  };

  const handleSwitchToBoardView = () => {
    if (isPDF && hasUnsavedChangesInPDFView && !window.confirm(t("proposalPage.confirmLeaveListView", "Do you want to leave the list view and go back to the board? Your unsaved changes will be lost."))) {
      return;
    }
    setIsPDF(false);
  };

  return (
    <div className="header">
      <div className="headerContent">
        {!proposalBuildMode && (
          <div className="headerMainContent">
            <div className="headerLeftSection">
              <div className="headerTitleRow">
                {isTitleEditing ? (
                  <input
                    type="text"
                    name="title"
                    aria-label={t("header.editTitle", {}, { default: "Edit title" })}
                    value={inputs.title || ""}
                    onChange={handleChange}
                    onFocus={(e) => e.target.select()}
                    onBlur={saveTitle}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        titleCancelledRef.current = true;
                        e.currentTarget.blur();
                      }
                    }}
                    className="headerTitle MH-Type-Heading-Base"
                    style={{
                      fontStyle: "normal",
                      color: "#171717",
                      margin: 0,
                      flex: 1,
                      background: "white",
                      border: "1px solid #e6e6e6",
                      borderRadius: "4px",
                      padding: "4px 8px"
                    }}
                    autoFocus
                  />
                ) : (
                  <div className="headerTitleWrapper">
                    <Tooltip
                      content={t("header.clickToRename", {}, {
                        default: "Click to rename the project",
                      })}
                      side="bottom"
                      delayMs={650}
                      maxWidth={400}
                    >
                      <div
                        className="headerTitleEditable"
                        role="button"
                        tabIndex={0}
                        aria-label={t("header.editTitle", {}, { default: "Edit title" })}
                        onClick={handleEditIconClick}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleEditIconClick();
                          }
                        }}
                      >
                        <h1 className="headerTitle">
                          {inputs.title || proposal?.title || t("header.myProjectBoard", "My Project Board")}
                        </h1>
                        <PencilIcon
                          className="headerTitleEditIcon"
                          aria-hidden="true"
                          style={{ color: "#171717" }}
                        />
                      </div>
                    </Tooltip>
                  </div>
                )}
              </div>
              
              <div className="headerInfoRow">
                <div className="headerViewControls">
                  <ButtonGroup
                    type="Round"
                    size="Small"
                    selectionMode="single"
                    selectionRequired
                    value={isPDF ? "list" : "board"}
                    onChange={(next) => {
                      if (next === "list") {
                        setIsPDF(true);
                      } else {
                        handleSwitchToBoardView();
                      }
                    }}
                    items={[
                      {
                        value: "board",
                        label: t("proposalPage.viewBoard", {}, { default: "Board View" }),
                        // icon: <PencilIcon />,
                      },
                      {
                        value: "list",
                        label: t(
                          "proposalPage.viewFlattenBoard",
                          {},
                          { default: "List View" }
                        ),
                        // icon: ListViewIcon,
                      },
                    ]}
                  />
                  {isPDF && (
                    <div className="headerDownloadTrigger">
                      <Tooltip
                        content={t("proposalPage.downloadTooltip", {}, { default: "Download content is based on the status and review step filters selected below." })}
                        side="bottom"
                      >
                        <Button
                          variant="text"
                          onClick={handleDownload}
                          leadingIcon={DownloadIcon}
                          style={{ color: NEUTRAL_LABEL_COLOR }}
                        >
                          {t("proposalPage.download", {}, { default: "Download" })}
                        </Button>
                      </Tooltip>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className={isLinked ? "studyLinkChip linked" : "studyLinkChip board"}
                  title={
                    isLinked
                      ? t("header.openStudyBuilder", {}, {
                          default: "Open the Study builder",
                        })
                      : undefined
                  }
                  onClick={() => router.push({
                    pathname: router.pathname,
                    query: { ...router.query, tab: "builder" },
                  })}
                >
                  <div className="studyLinkChipContent">
                    {isLinked ? (
                      <LinkIcon aria-hidden="true" className="studyLinkIcon" style={STUDY_LINK_ICON} />
                    ) : (
                      <LinkOffIcon aria-hidden="true" className="studyLinkIcon" style={STUDY_LINK_ICON} />
                    )}
                    <span>
                      {isLinked
                        ? t("header.studyLinked", {}, { default: "Linked" })
                        : t("header.unlinked", "Unlinked")}
                    </span>
                  </div>
                </button>
                <MainProjectChip proposalId={proposal?.id} user={user} />

                <span className="headerInfoDivider" aria-hidden="true" />
                <div className="collaboratorArray">
                  {boardPeople.map((person) => (
                    <Chip
                      key={person.id}
                      variant="static"
                      tone="neutral"
                      label={person.username || ""}
                      title={person.username || ""}
                    />
                  ))}
                  {canManageBoardPeople && (
                    <IconButton
                      variant="text"
                      icon={<AddIcon style={{ color: NEUTRAL_LABEL_COLOR, width: "18px", height: "18px" }} />}
                      ariaLabel={t("header.addCollaborator", {}, { default: "Add collaborator" })}
                      title={t("header.addCollaborator", {}, { default: "Add collaborator" })}
                      onClick={() => setShowPeopleModal(true)}
                    />
                  )}
                </div>

              </div>
            </div>

            <div className="headerRightSection">
            </div>
          </div>
        )}

        {proposalBuildMode && (
          <div>
            <div className="headerTitleRow">
              <IconButton
                variant="text"
                icon={<PencilIcon />}
                onClick={handleEditIconClick}
                ariaLabel={t("header.editTitle", {}, { default: "Edit title" })}
              />
              <label htmlFor="title" style={{ flex: 1 }}>
                <input
                  ref={titleInputRef}
                  type="text"
                  id="propsalTitle"
                  name="title"
                  value={inputs.title}
                  onChange={handleChange}
                  required
                  className="title"
                  placeholder={t("header.titlePlaceholder", "Enter project board title")}
                />
              </label>
            </div>

            <div>
              <label htmlFor="description">
                <textarea
                  id="description"
                  name="description"
                  value={inputs.description}
                  onChange={handleChange}
                  rows="1"
                  className="description"
                  placeholder={t("header.descriptionPlaceholder", "Enter project board description")}
                />
              </label>
            </div>

            {isClassTemplateBoard(proposal) && (
              <div className="MH-Type-Body-Base" style={{ marginBottom: "8px", color: "#5D5763" }}>
                {t("header.classTemplateReadOnly", "Class template (used by class board)")}
              </div>
            )}

            {user?.permissions.map((p) => p?.name).includes("ADMIN") && (
              <>
                <div>
                  <label htmlFor="isTemplate">
                    <div className="checkboxField">
                      <input
                        type="checkbox"
                        id="isTemplate"
                        name="isTemplate"
                        checked={inputs.isTemplate}
                        onChange={toggleBoolean}
                      />
                      <span>{t("header.publicTemplate", "Public template")}</span>
                    </div>
                  </label>
                </div>
              </>
            )}

            {/* <div>
              <label htmlFor="isSubmitted">
                <div className="checkboxField">
                  <input
                    type="checkbox"
                    id="isSubmitted"
                    name="isSubmitted"
                    checked={inputs?.isSubmitted || false}
                    onChange={toggleBoolean}
                  />
                  <span>Submit as a template</span>
                </div>
              </label>
            </div> */}

            <div>
              <label htmlFor="allowMovingSections">
                <div className="checkboxField">
                  <input
                    type="checkbox"
                    id="allowMovingSections"
                    name="allowMovingSections"
                    checked={inputs?.settings?.allowMovingSections || false}
                    onChange={toggleSettingsBoolean}
                  />
                  <span>{t("header.allowMovingSections", "Allow moving sections")}</span>
                </div>
              </label>
            </div>

            <div>
              <label htmlFor="allowMovingCards">
                <div className="checkboxField">
                  <input
                    type="checkbox"
                    id="allowMovingCards"
                    name="allowMovingCards"
                    checked={inputs?.settings?.allowMovingCards || false}
                    onChange={toggleSettingsBoolean}
                  />
                  <span>{t("header.allowMovingCards", "Allow moving cards")}</span>
                </div>
              </label>
            </div>

            <div>
              <label htmlFor="allowAddingSections">
                <div className="checkboxField">
                  <input
                    type="checkbox"
                    id="allowAddingSections"
                    name="allowAddingSections"
                    checked={inputs?.settings?.allowAddingSections || false}
                    onChange={toggleSettingsBoolean}
                  />
                  <span>{t("header.allowAddingSections", "Allow adding new sections")}</span>
                </div>
              </label>
            </div>

            <div>
              <label htmlFor="allowAddingCards">
                <div className="checkboxField">
                  <input
                    type="checkbox"
                    id="allowAddingCards"
                    name="allowAddingCards"
                    checked={inputs?.settings?.allowAddingCards || false}
                    onChange={toggleSettingsBoolean}
                  />
                  <span>{t("header.allowAddingCards", "Allow adding new cards")}</span>
                </div>
              </label>
            </div>
          </div>
        )}

        {!isTitleEditing && (inputs.description !== proposal?.description ||
          inputs.isTemplate !== proposal?.isTemplate ||
          inputs.settings !== proposal?.settings ||
          inputs.isSubmitted !== proposal?.isSubmitted) && (
          <div>
            <Button
              variant="filled"
              onClick={async () => {
                const res = await updateProposal();
              }}
            >
              {loading
                ? t("header.saving", {}, { default: "Saving" })
                : t("header.save", {}, { default: "Save" })}
            </Button>
          </div>
        )}
      </div>
      {showPeopleModal && linksBoard && (
        <AddCollaboratorModal
          proposal={linksBoard}
          user={user}
          onClose={() => setShowPeopleModal(false)}
          classIds={peopleClassIds({ kind: "board", object: linksBoard, user })}
          title={t(
            "studyBoardLinks.boardPeopleTitle",
            { title: linksBoard.title || t("linkedBoard.untitledBoard", {}, { default: "Untitled project board" }) },
            { default: "Collaborators of “{{title}}”" }
          )}
          saveCollaborators={saveBoardPeople}
        />
      )}
    </div>
  );
}
