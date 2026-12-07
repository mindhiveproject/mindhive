// Writes of a board milestone status (ProposalBoard.milestoneStatus plus the
// legacy columns). Plain CommonJS so node:test can load it.
//
// Who moved a board milestone into SUBMITTED / FINISHED, and when — the same
// shape setStudyDataCollection stamps on study milestones
// (keystone/lib/studyDataCollection.js):
// - entering SUBMITTED stamps submittedBy / submittedAt;
// - entering FINISHED stamps finishedBy / finishedAt (submitted kept);
// - staying locked (toggling comments, FINISHED -> SUBMITTED) keeps what was
//   stamped, minus finished* once no longer finished;
// - any other status (reopened, not started) drops them.

// Submitted and finished both keep a milestone's cards locked.
const LOCKED_STATUSES = ["SUBMITTED", "FINISHED"];
const STAMP_FIELDS = ["submittedBy", "submittedAt", "finishedBy", "finishedAt"];

function isLockedStatus(status) {
  return LOCKED_STATUSES.includes(status);
}

// `entry` is the new { status, openFor... } entry, `previous` the stored one.
// `actor` is { id, username }; `now` an ISO time (defaults to the clock).
function stampMilestoneEntry(entry, previous, { actor, now } = {}) {
  const status = entry?.status;
  if (!isLockedStatus(status)) return entry;

  const prev = previous || {};
  const wasLocked = isLockedStatus(prev.status);
  const stamped = { ...entry };
  if (wasLocked) {
    for (const field of STAMP_FIELDS) {
      if (prev[field] !== undefined) stamped[field] = prev[field];
    }
  }

  const by = actor?.id
    ? { id: actor.id, username: actor.username || null }
    : null;
  const at = now || new Date().toISOString();

  if (status === "SUBMITTED") {
    if (!wasLocked && by) {
      stamped.submittedBy = by;
      stamped.submittedAt = at;
    }
    delete stamped.finishedBy;
    delete stamped.finishedAt;
  } else if (status === "FINISHED" && prev.status !== "FINISHED" && by) {
    stamped.finishedBy = by;
    stamped.finishedAt = at;
  }
  return stamped;
}

const DEFAULT_STATUS = "NOT_STARTED";

/**
 * Patch for ProposalBoard.update that moves one milestone's status.
 * `options.actor` ({ id, username }) is who acts; it is stamped as
 * submittedBy / finishedBy when the milestone enters SUBMITTED / FINISHED.
 */
function buildDualWriteUpdate(
  milestone,
  { status, openForComments, openForParticipation },
  existingMilestoneStatus = {},
  options = {}
) {
  if (!milestone?.key) {
    return {};
  }

  const baseEntry = { status: status || DEFAULT_STATUS };

  if (milestone.statusTarget === "study") {
    baseEntry.openForParticipation = !!openForParticipation;
  } else {
    baseEntry.openForComments = !!openForComments;
  }

  const entry = stampMilestoneEntry(
    baseEntry,
    existingMilestoneStatus?.[milestone.key] || {},
    options
  );

  const milestoneStatus = {
    ...(existingMilestoneStatus || {}),
    [milestone.key]: entry,
  };

  const patch = { milestoneStatus };

  if (milestone.legacyBoardStatusField) {
    patch[milestone.legacyBoardStatusField] = entry.status;
  }
  if (milestone.legacyOpenForCommentsField) {
    patch[milestone.legacyOpenForCommentsField] = !!openForComments;
  }

  if (milestone.statusTarget === "study") {
    // `study` is a relationship on ProposalBoard, so Keystone types the input
    // as StudyRelateToOneForUpdateInput — raw scalar fields are rejected. Wrap
    // the write in `{ update: {...} }` so Keystone runs a nested update on the
    // linked Study row.
    const studyUpdate = {
      dataCollectionStatus: entry.status,
      dataCollectionOpenForParticipation: !!openForParticipation,
    };
    // Restore the pre-milestone-refactor behavior: when a student submits the
    // data-collection action for the first time, stamp Study.dataCollectionData
    // to REAL_DATA. Research exports key on this field; leaving it at the
    // default NOT_DEFINED silently undercounts real-data submissions.
    if (entry.status === "SUBMITTED") {
      studyUpdate.dataCollectionData = "REAL_DATA";
    }
    patch.study = { update: studyUpdate };
  }

  return patch;
}

module.exports = {
  LOCKED_STATUSES,
  isLockedStatus,
  stampMilestoneEntry,
  buildDualWriteUpdate,
};

