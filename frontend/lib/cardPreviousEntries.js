import { isActionCard } from "./milestones";
import { isLockedMilestoneStatus } from "./milestoneStatus";
import {
  appendPreviousEntry,
  flattenPreviousEntries,
} from "./previousEntriesShape";

/**
 * A proposal card is locked once its section's first milestone, or any
 * milestone the card is included in, was submitted (or finished, for data
 * collection). A locked card keeps
 * `content` frozen (the original entry) and is edited in `revisedContent`.
 */
export function isCardLocked(card, sectionCards = [], submitStatuses = {}) {
  const firstAction = sectionCards.find((c) => isActionCard(c));
  const submissionStage = firstAction?.milestone?.key || firstAction?.type;
  const submissionStatus =
    submitStatuses[submissionStage] ||
    (firstAction?.type && submitStatuses[firstAction.type]);
  const isCardSubmitted = card?.settings?.includeInReviewSteps?.some(
    (step) => isLockedMilestoneStatus(submitStatuses[step])
  );
  return isLockedMilestoneStatus(submissionStatus) || !!isCardSubmitted;
}

// The field the student currently edits on the card.
export function editableCardContent(card, locked) {
  return locked ? card?.revisedContent || card?.content || "" : card?.content || "";
}

// previousEntries with one more attempt for this milestone: every submission
// is kept (see previousEntriesShape.js). `extras`: { actor, setByTeacher }.
export function withPreviousEntry(card, milestone, content, extras = {}) {
  return appendPreviousEntry(card, milestone, content, extras);
}

/**
 * Entries shown under "Your previous entries", oldest first: every attempt
 * of every milestone. The legacy original entry (`content`, frozen when the
 * card locked) comes first, unless a milestone snapshot already holds that
 * same text.
 */
export function listPreviousEntries(card, locked) {
  const snapshots = flattenPreviousEntries(card);
  const original = card?.content || "";
  const showOriginal =
    locked &&
    !!original &&
    !snapshots.some((entry) => (entry.content || "") === original);
  return showOriginal
    ? [
        {
          key: "__original__",
          entryKey: "__original__",
          isOriginal: true,
          content: original,
        },
        ...snapshots,
      ]
    : snapshots;
}
