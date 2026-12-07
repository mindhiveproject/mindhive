import { useApolloClient, useMutation, useQuery } from "@apollo/client";
import { useState } from "react";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import { DASHBOARD_PROJECT_CARDS_QUERY } from "../../../../../Queries/Classes";
import {
  UPDATE_CARD_EDIT,
  UPDATE_PROJECT_BOARD,
} from "../../../../../Mutations/Proposal";
import { CREATE_LOG } from "../../../../../Mutations/Log";
import { PROPOSAL_QUERY } from "../../../../../Queries/Proposal";
import { RESOLVE_MILESTONES_FOR_BOARD } from "../../../../../Queries/Milestone";
import { useUser } from "../../../../../Utils/Access/User";
import { SET_STUDY_DATA_COLLECTION } from "../../../../../Queries/Study";
import { DATA_COLLECTION_REFETCH } from "../../../../../Builder/shared/studyDataCollection/useStudyDataCollection";
import {
  buildDualWriteUpdate,
  readMilestoneStatus,
} from "../../../../../../lib/milestoneStatus";
import {
  actionCardMatchesReviewStep,
  isActionCard,
  resolveMilestonesFromQuery,
} from "../../../../../../lib/milestones";
import {
  cardsInMilestone,
  isMilestoneSubmission,
  milestoneSubmissionLogInput,
  writeMilestoneSnapshots,
} from "../../../../../../lib/milestoneSubmission";

import Button from "../../../../../DesignSystem/Button";
import Chip from "../../../../../DesignSystem/Chip";
import MessageCard from "../../../../../DesignSystem/MessageCard";
import Modal from "../../../../../DesignSystem/Modal";
import ToggleSwitch from "../../../../../DesignSystem/ToggleSwitch";
import DashboardAssetIcon from "../DashboardAssetIcon";
import { classDashboardRefetchQueries } from "../useClassDashboardData";
import {
  STATUS_ICON_SRC,
  canReopenMilestone,
  milestoneStatusLabel,
} from "../dashboardUtils";

// Teachers don't pick a status: once a student has submitted a milestone they
// can reopen it (back to IN_PROGRESS, comments closed). A study milestone is
// only submitted (locked) or not, so its one action unlocks the study.
export default function MilestoneStatusModal({
  open,
  onClose,
  data,
  milestone,
  stage,
  classId,
  status: displayStatus = "NOT_STARTED",
  initiallyOpen = false,
}) {
  const { t } = useTranslation("classes");
  const isStudy = milestone?.statusTarget === "study";
  const project = data?.project;
  const student = data?.username;
  const [isOpenNow, setIsOpenNow] = useState(Boolean(initiallyOpen));
  const [pending, setPending] = useState(null);
  const [failed, setFailed] = useState(false);

  // Writes keep the stored status; the dashboard may show a derived one.
  const storedStatus =
    readMilestoneStatus(project, milestone?.key, milestone ? [milestone] : [])
      ?.status || "NOT_STARTED";
  const canReopen = canReopenMilestone(displayStatus, isStudy);

  const refetchQueries = classDashboardRefetchQueries(classId);
  const [updateBoard] = useMutation(UPDATE_PROJECT_BOARD, { refetchQueries });
  // Study milestones move with the study on every linked board, so they go
  // through setStudyDataCollection (keystone/lib/studyDataCollection.js).
  const [setDataCollection] = useMutation(SET_STUDY_DATA_COLLECTION, {
    refetchQueries: [...refetchQueries, ...DATA_COLLECTION_REFETCH],
  });
  const [updateCardContent] = useMutation(UPDATE_CARD_EDIT);
  const [createLog] = useMutation(CREATE_LOG);
  const client = useApolloClient();
  const { user } = useUser();

  const save = async ({ status, open: openFlag }) => {
    const studyId = project?.study?.id;
    if (isStudy && studyId) {
      await setDataCollection({
        variables:
          status === "IN_PROGRESS"
            ? { studyId, action: "REOPEN" }
            : { studyId, action: "SET_PARTICIPATION", open: !!openFlag },
      });
      return;
    }
    if (!milestone || !data?.projectId) return;
    if (!isStudy && isMilestoneSubmission(storedStatus, status)) {
      await submitForStudent({ status, open: openFlag });
      return;
    }
    await updateBoard({
      variables: {
        id: data.projectId,
        input: buildDualWriteUpdate(
          milestone,
          isStudy
            ? { status, openForParticipation: openFlag }
            : { status, openForComments: openFlag },
          project?.milestoneStatus || {},
          { actor: user }
        ),
      },
    });
  };

  // A teacher locking a board milestone leaves what the student's own
  // submission leaves (Actions/Proposal.js): a snapshot of each included
  // card in its previousEntries, then the status, then a Log row. Reads the
  // board fresh, with its cards' content and its template's milestones.
  const submitForStudent = async ({ status, open: openFlag }) => {
    const boardId = data.projectId;
    const [{ data: boardData }, { data: milestonesData }] = await Promise.all([
      client.query({
        query: PROPOSAL_QUERY,
        variables: { id: boardId },
        fetchPolicy: "network-only",
      }),
      client.query({
        query: RESOLVE_MILESTONES_FOR_BOARD,
        variables: { boardId },
        fetchPolicy: "network-only",
      }),
    ]);
    const board = boardData?.proposalBoard;
    const milestones = resolveMilestonesFromQuery(milestonesData);
    const boardMilestone =
      milestones.find((m) => m?.key === milestone.key) || milestone;
    const cards = cardsInMilestone(board, boardMilestone.key, milestones);

    await writeMilestoneSnapshots({
      board,
      cards,
      milestone: boardMilestone,
      milestones,
      updateCard: updateCardContent,
      actor: user,
      setByTeacher: true,
    });
    await updateBoard({
      variables: {
        id: boardId,
        input: buildDualWriteUpdate(
          boardMilestone,
          { status, openForComments: openFlag },
          board?.milestoneStatus || project?.milestoneStatus || {},
          { actor: user }
        ),
      },
    });
    await createLog({
      variables: {
        input: milestoneSubmissionLogInput({
          milestone: boardMilestone,
          userId: user?.id,
          boardId,
          classId: board?.usedInClass?.id || classId,
          cards,
          setByTeacher: true,
        }),
      },
    });
  };

  const run = async (action, work) => {
    setPending(action);
    setFailed(false);
    try {
      await work();
      return true;
    } catch (error) {
      console.error("Error updating milestone status:", error);
      setFailed(true);
      return false;
    } finally {
      setPending(null);
    }
  };

  const toggleOpen = (next) =>
    run("toggle", async () => {
      await save({ status: storedStatus, open: next });
      setIsOpenNow(next);
    });

  const reopen = async () => {
    const ok = await run("reopen", () =>
      save({ status: "IN_PROGRESS", open: false })
    );
    if (ok) onClose?.();
  };

  // The student's own action card for this milestone, opened in a new tab so
  // the teacher can submit it from there; falls back to the board itself.
  // The dashboard loads cards without their milestones, so fetch them here.
  const { data: cardsData } = useQuery(DASHBOARD_PROJECT_CARDS_QUERY, {
    variables: { id: data?.projectId },
    skip: !open || !data?.projectId,
  });
  const milestoneCardId = (cardsData?.proposalBoard?.sections || [])
    .flatMap((section) => section?.cards || [])
    .find(
      (card) =>
        isActionCard(card) &&
        ((milestone?.id && card?.milestone?.id === milestone.id) ||
          actionCardMatchesReviewStep(card, milestone?.key, [milestone]))
    )?.id;

  const goToMilestoneCard = () => {
    if (!data?.projectId) return;
    const params = new URLSearchParams({ selector: data.projectId });
    if (milestoneCardId) params.set("card", milestoneCardId);
    window.open(`/builder/projects?${params}`, "_blank");
  };

  const busy = Boolean(pending);
  const vars = {
    stage,
    student:
      student || t("dashboard.theStudent", {}, { default: "the student" }),
  };

  const body = (
    <>
      <div className="milestoneStatusRow">
        <Chip
          variant="static"
          tone="neutral"
          label={milestoneStatusLabel(displayStatus, t, isStudy)}
          leading={
            <DashboardAssetIcon
              src={STATUS_ICON_SRC[displayStatus] || STATUS_ICON_SRC.NOT_STARTED}
              size={20}
            />
          }
        />
      </div>

      {canReopen ? (
        <>
          {isStudy ? null : (
            <ToggleSwitch
              checked={isOpenNow}
              onChange={toggleOpen}
              loading={pending === "toggle"}
              disabled={busy && pending !== "toggle"}
              label={t("dashboard.openForComments", {}, {
                default: "Open for comments",
              })}
            />
          )}
          <MessageCard
            variant="information"
            message={
              isStudy
                ? t("dashboard.unlockStudyExplainer", vars, {
                    default:
                      "{{student}}'s study is locked because they submitted it for data collection. Unlocking closes participation and lets them edit the study and submit it again.",
                  })
                : t("dashboard.reopenExplainer", vars, {
                    default:
                      "Reopening sends {{stage}} back to {{student}} as In progress and closes comments, so they can edit their cards and submit again.",
                  })
            }
          />
        </>
      ) : (
        <>
          <MessageCard
            variant="neutral"
            message={
              isStudy
                ? t("dashboard.studyNotSubmittedYet", vars, {
                    default:
                      "{{student}} hasn't submitted their study for data collection yet, so it's still editable.",
                  })
                : t("dashboard.notSubmittedYet", vars, {
                    default:
                      "{{student}} hasn't submitted {{stage}} yet. Once they do, you can reopen it here for edits.",
                  })
            }
          />
          {isStudy ? null : (
            <MessageCard
              variant="information"
              message={t("dashboard.submitFromBoardInfo", vars, {
                default:
                  "Go to {{student}}'s {{stage}} milestone to submit it.",
              })}
              action={
                data?.projectId ? (
                  <Button variant="outline" onClick={goToMilestoneCard}>
                    {t("dashboard.goToMilestone", {}, {
                      default: "Go to milestone",
                    })}
                  </Button>
                ) : null
              }
            />
          )}
        </>
      )}

      {failed ? (
        <MessageCard
          variant="warning"
          message={t("dashboard.failedToUpdateStatusOrCards")}
        />
      ) : null}
    </>
  );

  const reopenLabel = isStudy
    ? t("dashboard.unlockStudy", {}, { default: "Unlock study" })
    : t("dashboard.reopenForEdits", {}, { default: "Reopen for edits" });

  const actions = canReopen ? (
    <>
      <Button variant="text" onClick={onClose} disabled={busy}>
        {t("dashboard.cancel", {}, { default: "Cancel" })}
      </Button>
      <Button variant="filled" onClick={reopen} disabled={busy}>
        {pending === "reopen"
          ? t("dashboard.reopening", {}, { default: "Reopening…" })
          : reopenLabel}
      </Button>
    </>
  ) : (
    <Button variant="filled" onClick={onClose}>
      {t("dashboard.close", {}, { default: "Close" })}
    </Button>
  );

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      maxWidth={520}
      title={
        <StyledTitle>
          <span className="milestoneStatusTitle">{stage}</span>
          {data?.projectTitle ? (
            <span className="milestoneStatusSubtitle">
              {student ? `${student} · ` : ""}
              {data.projectTitle}
            </span>
          ) : null}
        </StyledTitle>
      }
      actions={actions}
    >
      <StyledBody>{body}</StyledBody>
    </Modal>
  );
}

const StyledTitle = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;

  .milestoneStatusTitle {
    font: var(--MH-Type-Title-Large);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  .milestoneStatusSubtitle {
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
`;

const StyledBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;

  > .DesignSystem-MessageCard {
    align-self: stretch;
  }
`;
