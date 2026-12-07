// What a board milestone submission leaves behind, whoever submits it (the
// student from the milestone's action page, or a teacher from the class
// dashboard): a snapshot of each included card's entry in the card's
// previousEntries, and a Log row with the cards as submitted.
import { cardIncludedInReviewStep } from "./milestones";
import { buildSubmitStatuses, isLockedMilestoneStatus } from "./milestoneStatus";
import {
  editableCardContent,
  isCardLocked,
  withPreviousEntry,
} from "./cardPreviousEntries";

const byPosition = (a, b) => (a?.position ?? 0) - (b?.position ?? 0);

// A move that locks the milestone's cards (into SUBMITTED / FINISHED from an
// editable status) is a submission and takes a snapshot.
export function isMilestoneSubmission(fromStatus, toStatus) {
  return !isLockedMilestoneStatus(fromStatus) && isLockedMilestoneStatus(toStatus);
}

// The board's cards included in this milestone, in board order.
export function cardsInMilestone(board, stepKey, milestones = []) {
  return (
    board?.sections
      ?.slice()
      ?.sort(byPosition)
      ?.flatMap(
        (section) =>
          section?.cards
            ?.filter((card) => cardIncludedInReviewStep(card, stepKey, milestones))
            ?.sort(byPosition) || []
      ) || []
  );
}

// `{ id, previousEntries }` per card, the snapshot being what the student
// edits on the card. `board` must be the board as it stood before the
// submission, so a card's locked state is read from before this milestone
// locks it. `extras` ({ actor, setByTeacher }) is recorded on each attempt.
export function milestoneSnapshotWrites(
  board,
  cards,
  milestone,
  milestones = [],
  extras = {}
) {
  const submitStatuses = buildSubmitStatuses(board, milestones);
  return (cards || [])
    .filter((card) => card?.id)
    .map((card) => {
      const sectionCards =
        board?.sections?.find((section) =>
          section?.cards?.some((c) => c?.id === card.id)
        )?.cards || [];
      const locked = isCardLocked(card, sectionCards, submitStatuses);
      return {
        id: card.id,
        previousEntries: withPreviousEntry(
          card,
          milestone,
          editableCardContent(card, locked),
          extras
        ),
      };
    });
}

// Writes the snapshots with UPDATE_CARD_EDIT (`updateCard` is its mutate fn).
export function writeMilestoneSnapshots({
  board,
  cards,
  milestone,
  milestones,
  updateCard,
  actor,
  setByTeacher = false,
}) {
  return Promise.all(
    milestoneSnapshotWrites(board, cards, milestone, milestones, {
      actor,
      setByTeacher,
    }).map(
      ({ id, previousEntries }) =>
        updateCard({ variables: { id, input: { previousEntries } } })
    )
  );
}

// Input for CREATE_LOG recording the submission.
export function milestoneSubmissionLogInput({
  milestone,
  userId,
  boardId,
  classId,
  cards,
  setByTeacher = false,
}) {
  const content = { proposalSnapshot: cards || [] };
  if (setByTeacher) content.setByTeacher = true;
  const input = {
    event: milestone?.logEventName || "PROPOSAL_SUBMITTED_FOR_REVIEW",
    user: { connect: { id: userId } },
    proposal: { connect: { id: boardId } },
    content,
  };
  if (classId) input.class = { connect: { id: classId } };
  return input;
}
