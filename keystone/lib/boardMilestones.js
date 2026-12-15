// Each project board's milestones and where the board is in them, for the
// dashboard overview.
//
// A board's milestones are the ones the board builder and the class dashboard
// show for it: the milestone action cards on the board's template, in section
// and card order, each resolved against the platform milestones merged with
// the template's own (frontend/lib/templateBoardActionCards.js and
// keystone/mutations/resolveMilestonesForBoard.ts). So a class whose template
// adds a "Pilot test" step, or drops peer feedback, gets exactly those steps.
//
// Reads use Prisma in a few batched queries, whatever the number of boards.

const { readJson } = require("./classDashboard");

// The platform milestones as milestoneSeed.ts creates them, in their order.
// Used for ordering, and in place of the Milestone rows on a database that
// was never seeded (a fresh local one).
const DEFAULT_GLOBAL_MILESTONES = [
  {
    id: "default:submitted_as_proposal",
    key: "submitted_as_proposal",
    title: "Proposal Feedback",
    scope: "global",
    actionCardType: "ACTION_SUBMIT",
    statusTarget: "board",
    legacyBoardStatusField: "submitProposalStatus",
    legacyOpenForCommentsField: "submitProposalOpenForComments",
    logEventName: "PROPOSAL_SUBMITTED_FOR_REVIEW",
    isActive: true,
    canReview: [{ name: "MENTOR" }, { name: "TEACHER" }, { name: "SCIENTIST" }],
  },
  {
    id: "default:peer_review",
    key: "peer_review",
    title: "Peer Feedback",
    scope: "global",
    actionCardType: "ACTION_PEER_FEEDBACK",
    statusTarget: "board",
    legacyBoardStatusField: "peerFeedbackStatus",
    legacyOpenForCommentsField: "peerFeedbackOpenForComments",
    logEventName: "PROPOSAL_SUBMITTED_FOR_PEER_REVIEW",
    isActive: true,
    canReview: [{ name: "MENTOR" }, { name: "TEACHER" }, { name: "SCIENTIST" }, { name: "STUDENT" }],
  },
  {
    id: "default:data_collection",
    key: "data_collection",
    title: "Data Collection",
    scope: "global",
    actionCardType: "ACTION_COLLECTING_DATA",
    statusTarget: "study",
    legacyBoardStatusField: "",
    legacyOpenForCommentsField: "",
    logEventName: "STUDY_SUBMITTED_FOR_DATA_COLLECTION",
    isActive: true,
    canReview: [],
  },
  {
    id: "default:project_report",
    key: "project_report",
    title: "Project Report",
    scope: "global",
    actionCardType: "ACTION_PROJECT_REPORT",
    statusTarget: "board",
    legacyBoardStatusField: "projectReportStatus",
    legacyOpenForCommentsField: "projectReportOpenForComments",
    logEventName: "PROJECT_SUBMITTED_FOR_REPORT",
    isActive: true,
    canReview: [{ name: "MENTOR" }, { name: "TEACHER" }, { name: "SCIENTIST" }],
  },
];
const GLOBAL_ORDER = DEFAULT_GLOBAL_MILESTONES.map((m) => m.key);

// Board columns that held a milestone's status before milestoneStatus.
const LEGACY_BOARD_FIELDS = new Set([
  "submitProposalStatus",
  "submitProposalOpenForComments",
  "peerFeedbackStatus",
  "peerFeedbackOpenForComments",
  "projectReportStatus",
  "projectReportOpenForComments",
]);

const MILESTONE_SELECT = {
  id: true,
  key: true,
  title: true,
  scope: true,
  templateBoardId: true,
  actionCardType: true,
  statusTarget: true,
  legacyBoardStatusField: true,
  legacyOpenForCommentsField: true,
  logEventName: true,
  position: true,
  isActive: true,
  canReview: { select: { name: true } },
};

// What a board needs selected for milestonesForBoards and boardProgress.
const BOARD_MILESTONE_SELECT = {
  clonedFromId: true,
  _count: { select: { templateMilestones: true } },
};

const lower = (value) => String(value || "").toLowerCase();

/** A milestone as the overview uses it. */
function normalize(milestone) {
  const custom = milestone.scope === "template";
  const isStudy =
    milestone.statusTarget === "study" ||
    milestone.actionCardType === "ACTION_COLLECTING_DATA" ||
    lower(milestone.key) === "data_collection";
  return {
    id: milestone.id,
    key: milestone.key,
    // Platform milestones are named by the page, in the reader's language;
    // a template's own milestone keeps the title its teacher gave it.
    title: custom ? milestone.title || milestone.key : null,
    target: isStudy ? "study" : "board",
    statusField: milestone.legacyBoardStatusField || null,
    openField: milestone.legacyOpenForCommentsField || null,
    logEventName: milestone.logEventName || null,
    // Students review it: the Feedback Center's peer feedback.
    peer:
      (milestone.canReview || []).some((p) => p.name === "STUDENT") ||
      lower(milestone.key) === "peer_review",
  };
}

/**
 * The board whose action cards and template milestones decide a board's
 * milestones: the board itself when it owns template milestones (a class
 * template, or an independent copy), else the board it was made from, else
 * the board itself. As getTemplateBoardId in resolveMilestonesForBoard.ts.
 */
function sourceBoardId(board) {
  if (board._count?.templateMilestones > 0) return board.id;
  return board.clonedFromId || board.id;
}

/**
 * The milestones listed for one source board: its action cards in the
 * order the board shows them, resolved to milestones; inactive ones and repeats left out.
 * `cards` carry sectionPosition; `pool` is the source's template milestones
 * followed by the platform ones; `byId` finds a card's milestone outside it.
 */
function listMilestones(cards, pool, byId) {
  // As the board shows them: sections and cards without a position last.
  const at = (position) => (typeof position === "number" ? position : Infinity);
  const compare = (x, y) => (at(x) === at(y) ? 0 : at(x) - at(y));
  const ordered = [...cards].sort(
    (a, b) => compare(a.sectionPosition, b.sectionPosition) || compare(a.position, b.position)
  );
  const seen = new Set();
  const result = [];
  for (const card of ordered) {
    let milestone = null;
    if (card.milestoneId) {
      milestone = pool.find((m) => m.id === card.milestoneId) || byId.get(card.milestoneId);
    } else if (card.type) {
      milestone = pool.find((m) => m.actionCardType === card.type);
    }
    if (!milestone || milestone.isActive === false) continue;
    const idKey = `id:${milestone.id}`;
    const keyKey = `key:${lower(milestone.key)}`;
    if (seen.has(idKey) || seen.has(keyKey)) continue;
    seen.add(idKey);
    seen.add(keyKey);
    result.push(normalize(milestone));
  }
  return result;
}

/** Template milestones first (by position), then the platform ones; a template's milestone replaces the platform one with its key. */
function mergePool(globals, templates) {
  const templateKeys = new Set(templates.map((m) => lower(m.key)));
  return [
    ...[...templates].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    ...globals.filter((m) => !templateKeys.has(lower(m.key))),
  ];
}

const isActionCard = (card) =>
  !!card.milestoneId || (typeof card.type === "string" && card.type.startsWith("ACTION"));

/**
 * Milestones for each board. `boards` need BOARD_MILESTONE_SELECT.
 * Returns {
 *   sourceOf: Map boardId → source board id,
 *   sources: Map source id → { id, title, milestones },
 *   events: Map log event name → { key, title },
 * }
 */
async function milestonesForBoards(prisma, boards) {
  const sourceOf = new Map(boards.map((board) => [board.id, sourceBoardId(board)]));
  const sourceIds = [...new Set(sourceOf.values())];
  const result = { sourceOf, sources: new Map(), events: new Map() };
  if (!sourceIds.length) return result;

  const [sourceBoards, sections, globalRows, templateRows] = await Promise.all([
    prisma.proposalBoard.findMany({
      where: { id: { in: sourceIds } },
      select: { id: true, title: true },
    }),
    prisma.proposalSection.findMany({
      where: { boardId: { in: sourceIds } },
      select: { id: true, boardId: true, position: true },
    }),
    prisma.milestone.findMany({ where: { scope: "global" }, select: MILESTONE_SELECT }),
    prisma.milestone.findMany({
      where: { scope: "template", templateBoardId: { in: sourceIds } },
      select: MILESTONE_SELECT,
    }),
  ]);

  const cards = sections.length
    ? (
        await prisma.proposalCard.findMany({
          where: {
            sectionId: { in: sections.map((s) => s.id) },
            OR: [{ milestoneId: { not: null } }, { type: { startsWith: "ACTION" } }],
          },
          select: { id: true, sectionId: true, position: true, type: true, milestoneId: true },
        })
      ).filter(isActionCard)
    : [];

  const globals = (globalRows.length ? globalRows : DEFAULT_GLOBAL_MILESTONES).filter(
    (m) => m.isActive !== false
  );
  const byId = new Map([...globalRows, ...templateRows].map((m) => [m.id, m]));
  // A card can point at a milestone of another template (a copied board).
  const missing = [...new Set(cards.map((c) => c.milestoneId).filter((id) => id && !byId.has(id)))];
  if (missing.length) {
    const rows = await prisma.milestone.findMany({
      where: { id: { in: missing } },
      select: MILESTONE_SELECT,
    });
    for (const row of rows) byId.set(row.id, row);
  }

  const sectionById = new Map(sections.map((s) => [s.id, s]));
  const cardsBySource = new Map();
  for (const card of cards) {
    const section = sectionById.get(card.sectionId);
    if (!section) continue;
    const list = cardsBySource.get(section.boardId) || [];
    list.push({ ...card, sectionPosition: section.position });
    cardsBySource.set(section.boardId, list);
  }
  const templatesBySource = new Map();
  for (const row of templateRows) {
    if (row.isActive === false) continue;
    const list = templatesBySource.get(row.templateBoardId) || [];
    list.push(row);
    templatesBySource.set(row.templateBoardId, list);
  }

  const titleOf = new Map(sourceBoards.map((b) => [b.id, b.title]));
  for (const id of sourceIds) {
    const pool = mergePool(globals, templatesBySource.get(id) || []);
    result.sources.set(id, {
      id,
      title: titleOf.get(id) || "",
      milestones: listMilestones(cardsBySource.get(id) || [], pool, byId),
    });
  }

  for (const milestone of [...byId.values(), ...globals]) {
    if (milestone.logEventName && !result.events.has(milestone.logEventName)) {
      const { key, title } = normalize(milestone);
      result.events.set(milestone.logEventName, { key, title });
    }
  }
  return result;
}

/** The milestones of one board, from milestonesForBoards' result. */
function boardMilestones(loaded, boardId) {
  return loaded.sources.get(loaded.sourceOf.get(boardId))?.milestones || [];
}

/** A milestone's { status, open, submittedAt } on a board, as readMilestoneStatus reads it. */
function milestoneState(board, milestone, jsonAsText) {
  if (milestone.target === "study") {
    const status = board.study?.dataCollectionStatus;
    return {
      status: status === "SUBMITTED" || status === "FINISHED" ? status : "NOT_STARTED",
      open: !!board.study?.dataCollectionOpenForParticipation,
      submittedAt: null,
    };
  }
  const map = readJson(board.milestoneStatus, jsonAsText);
  let entry = null;
  if (map && typeof map === "object") {
    entry =
      map[milestone.key] ??
      Object.entries(map).find(([key]) => lower(key) === lower(milestone.key))?.[1] ??
      null;
  }
  if (entry && typeof entry.status === "string") {
    return {
      status: entry.status,
      open: !!entry.openForComments,
      submittedAt: entry.submittedAt || null,
    };
  }
  const statusField = LEGACY_BOARD_FIELDS.has(milestone.statusField) ? milestone.statusField : null;
  const openField = LEGACY_BOARD_FIELDS.has(milestone.openField) ? milestone.openField : null;
  return {
    status: (statusField && board[statusField]) || "NOT_STARTED",
    open: !!(openField && board[openField]),
    submittedAt: null,
  };
}

/**
 * Where a board is in its milestones: the first one it has not finished
 * ("done" when it finished them all), and that milestone when it was
 * submitted and waits for feedback. A study milestone that was submitted is
 * collecting data, not waiting for anyone.
 */
function boardProgress(board, milestones, jsonAsText) {
  for (const milestone of milestones) {
    const state = milestoneState(board, milestone, jsonAsText);
    if (state.status === "FINISHED") continue;
    const waiting = state.status === "SUBMITTED" && milestone.target !== "study";
    return {
      current: milestone.key,
      waitingFor: waiting ? milestone : null,
      submittedAt: waiting ? state.submittedAt : null,
    };
  }
  return { current: "done", waitingFor: null, submittedAt: null };
}

/** A step of a strip: the key, and a title only for a template's own milestone. */
const stepOf = (milestone) => ({ key: milestone.key, title: milestone.title });

/** Platform milestones in their usual order, for the strip across MindHive. */
async function globalMilestones(prisma) {
  const rows = await prisma.milestone.findMany({
    where: { scope: "global", isActive: true },
    select: MILESTONE_SELECT,
  });
  const order = (m) => {
    const index = GLOBAL_ORDER.indexOf(lower(m.key));
    return index === -1 ? GLOBAL_ORDER.length : index;
  };
  return (rows.length ? rows : DEFAULT_GLOBAL_MILESTONES)
    .slice()
    .sort((a, b) => order(a) - order(b) || (a.position ?? 0) - (b.position ?? 0))
    .map(normalize);
}

/** Every milestone submission event name, platform and template ones. */
async function submissionEvents(prisma) {
  const rows = await prisma.milestone.findMany({ select: { logEventName: true } });
  return [
    ...new Set(
      [...rows, ...DEFAULT_GLOBAL_MILESTONES].map((m) => m.logEventName).filter(Boolean)
    ),
  ];
}

module.exports = {
  BOARD_MILESTONE_SELECT,
  DEFAULT_GLOBAL_MILESTONES,
  boardMilestones,
  boardProgress,
  globalMilestones,
  listMilestones,
  mergePool,
  milestoneState,
  milestonesForBoards,
  normalize,
  sourceBoardId,
  stepOf,
  submissionEvents,
};
