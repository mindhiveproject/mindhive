// The dashboard Home overview: for the signed-in person, what needs them, what
// they are waiting on, where their projects, studies and opportunities are,
// and what happened lately. One request instead of one per widget.
//
// Everything here is about the caller's own things: boards they are on,
// classes they study in or teach, studies they author or collaborate on,
// opportunities they sponsor. Admins also get platform totals. Reads use
// Prisma with those membership filters, so each section costs a few queries
// whatever the number of boards. Only titles, codes, ids, usernames of
// teammates and counts leave the server; review authors never do, since peer
// feedback can be anonymous.
//
// The response holds codes, not sentences: the frontend picks the words
// (components/Dashboard/Home/Overview) so the page can be translated.

const { readJson } = require("./classDashboard");

const DAY_MS = 24 * 60 * 60 * 1000;
// A board counts as active when it was created or changed within this window.
const ACTIVE_DAYS = 365;
// Recent activity, new feedback and submissions.
const RECENT_DAYS = 14;
// A project whose cards and board have not changed for this long is inactive.
const INACTIVE_DAYS = 14;
// Assignments older than this no longer show as open.
const ASSIGNMENT_DAYS = 90;
// Participants "this week".
const PARTICIPATION_DAYS = 7;
// A review request older than this is urgent.
const URGENT_WAIT_DAYS = 3;
const MAX_ACTIVITY = 8;

// The research cycle of a class project, in order. A board is at the first
// step it has not finished (see boardStage).
const BOARD_STAGES = [
  "proposal",
  "proposalFeedback",
  "build",
  "peerFeedback",
  "collect",
  "report",
  "done",
];

// A study's life, from Study.status.
const STUDY_STAGES = ["working", "inReview", "reviewed", "collecting", "completed"];
const STUDY_STAGE_BY_STATUS = {
  WORKING: "working",
  SUBMITTED_AS_PROPOSAL: "inReview",
  READY_FOR_REVIEW: "inReview",
  IN_REVIEW: "inReview",
  REVIEWED: "reviewed",
  COLLECTING_DATA: "collecting",
  DATA_COLLECTION_IS_COMPLETED: "completed",
};

// A Connect opportunity's life, from Opportunity.status (archived left out).
const OPPORTUNITY_STAGES = ["draft", "inReview", "accepted", "published", "closed"];
const OPPORTUNITY_STAGE_BY_STATUS = {
  draft: "draft",
  returned: "draft",
  pending_review: "inReview",
  pre_selected: "accepted",
  accepted: "accepted",
  published: "published",
  closed: "closed",
};

// The global milestones a board moves through, with the board columns that
// held their status before ProposalBoard.milestoneStatus existed.
const LEGACY_MILESTONE_FIELDS = {
  submitted_as_proposal: ["submitProposalStatus", "submitProposalOpenForComments"],
  peer_review: ["peerFeedbackStatus", "peerFeedbackOpenForComments"],
  project_report: ["projectReportStatus", "projectReportOpenForComments"],
};

// Log events written when a milestone is submitted (milestoneSeed.ts).
const SUBMIT_EVENTS = {
  PROPOSAL_SUBMITTED_FOR_REVIEW: "submitted_as_proposal",
  PROPOSAL_SUBMITTED_FOR_PEER_REVIEW: "peer_review",
  STUDY_SUBMITTED_FOR_DATA_COLLECTION: "data_collection",
  PROJECT_SUBMITTED_FOR_REPORT: "project_report",
};

const PROFILE_REF = { select: { id: true, username: true } };

const BOARD_SELECT = {
  id: true,
  title: true,
  isMain: true,
  authorId: true,
  usedInClassId: true,
  createdAt: true,
  updatedAt: true,
  milestoneStatus: true,
  submitProposalStatus: true,
  submitProposalOpenForComments: true,
  peerFeedbackStatus: true,
  peerFeedbackOpenForComments: true,
  projectReportStatus: true,
  projectReportOpenForComments: true,
  collaborators: { select: { id: true } },
  study: {
    select: {
      id: true,
      dataCollectionStatus: true,
      dataCollectionOpenForParticipation: true,
    },
  },
};

const daysAgo = (now, days) => new Date(now.getTime() - days * DAY_MS);
const iso = (date) => (date ? new Date(date).toISOString() : null);
const olderThan = (date, now, days) =>
  !!date && now.getTime() - new Date(date).getTime() > days * DAY_MS;

// Student boards only: class templates and the copies teachers keep as
// templates are not anyone's project.
// `extra` conditions are ANDed on, so none of them can replace this one's OR.
const studentBoardWhere = (now, ...extra) => ({
  AND: [
    { isTemplate: false },
    { templateForClasses: { none: {} } },
    { templatesForClass: { none: {} } },
    {
      OR: [
        { updatedAt: { gte: daysAgo(now, ACTIVE_DAYS) } },
        { createdAt: { gte: daysAgo(now, ACTIVE_DAYS) } },
      ],
    },
    ...extra,
  ],
});

/** A milestone's { status, open } on a board, as the teacher dashboard reads it. */
function milestoneState(board, key, jsonAsText) {
  if (key === "data_collection") {
    const status = board.study?.dataCollectionStatus;
    return {
      status: status === "SUBMITTED" || status === "FINISHED" ? status : "NOT_STARTED",
      open: !!board.study?.dataCollectionOpenForParticipation,
    };
  }
  const map = readJson(board.milestoneStatus, jsonAsText) || {};
  const entry = map && typeof map === "object" ? map[key] : null;
  if (entry?.status) {
    return { status: entry.status, open: !!entry.openForComments };
  }
  const legacy = LEGACY_MILESTONE_FIELDS[key];
  if (legacy) {
    return { status: board[legacy[0]] || "NOT_STARTED", open: !!board[legacy[1]] };
  }
  return { status: "NOT_STARTED", open: false };
}

/**
 * Where a class project is in the research cycle, and which milestone it
 * waits on (submitted, not yet reviewed), if any. A step is passed once its
 * review is finished; data collection once the study has finished collecting.
 */
function boardStage(board, jsonAsText) {
  const state = (key) => milestoneState(board, key, jsonAsText).status;
  const proposal = state("submitted_as_proposal");
  if (proposal !== "FINISHED") {
    return proposal === "SUBMITTED"
      ? { stage: "proposalFeedback", waitingFor: "submitted_as_proposal" }
      : { stage: "proposal", waitingFor: null };
  }
  const peer = state("peer_review");
  if (peer !== "FINISHED") {
    return peer === "SUBMITTED"
      ? { stage: "peerFeedback", waitingFor: "peer_review" }
      : { stage: "build", waitingFor: null };
  }
  if (state("data_collection") !== "FINISHED") {
    return { stage: "collect", waitingFor: null };
  }
  const report = state("project_report");
  if (report === "FINISHED") return { stage: "done", waitingFor: null };
  return {
    stage: "report",
    waitingFor: report === "SUBMITTED" ? "project_report" : null,
  };
}

function emptyStages(keys) {
  return Object.fromEntries(keys.map((key) => [key, { count: 0, attention: 0 }]));
}

/** Counts per stage; `attentionOf(item)` marks the ones that need someone. */
function countStages(keys, items, stageOf, attentionOf = () => false) {
  const stages = emptyStages(keys);
  for (const item of items) {
    const stage = stageOf(item);
    if (!stages[stage]) continue;
    stages[stage].count += 1;
    if (attentionOf(item)) stages[stage].attention += 1;
  }
  return stages;
}

const byPriority = (a, b) =>
  (a.priority ?? 2) - (b.priority ?? 2) ||
  String(a.due || "9999").localeCompare(String(b.due || "9999")) ||
  String(a.since || "9999").localeCompare(String(b.since || "9999"));

const byRecent = (a, b) => String(b.at || "").localeCompare(String(a.at || ""));

function emptySection() {
  return { pipelines: [], needs: [], waiting: [], activity: [], areas: [] };
}

/** When each board last submitted each milestone, from the Log. */
async function lastSubmissions(prisma, boardIds) {
  if (!boardIds.length) return new Map();
  const logs = await prisma.log.findMany({
    where: { proposalId: { in: boardIds }, event: { in: Object.keys(SUBMIT_EVENTS) } },
    select: { proposalId: true, event: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const result = new Map();
  for (const log of logs) {
    const key = `${log.proposalId}:${SUBMIT_EVENTS[log.event]}`;
    if (!result.has(key)) result.set(key, log.createdAt);
  }
  return result;
}

/** Milestone submissions on these boards since `since`, newest first. */
async function recentSubmissions(prisma, boardIds, since, excludeUserId) {
  if (!boardIds.length) return [];
  return prisma.log.findMany({
    where: {
      proposalId: { in: boardIds },
      event: { in: Object.keys(SUBMIT_EVENTS) },
      createdAt: { gte: since },
      ...(excludeUserId ? { NOT: { userId: excludeUserId } } : {}),
    },
    select: {
      event: true,
      createdAt: true,
      user: PROFILE_REF,
      proposal: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_ACTIVITY,
  });
}

function submissionActivity(log) {
  return {
    kind: "submitted",
    actor: log.user?.username || null,
    milestone: SUBMIT_EVENTS[log.event],
    title: log.proposal?.title || "",
    at: iso(log.createdAt),
    target: { type: "board", id: log.proposal?.id },
  };
}

// ---------------------------------------------------------------- student

async function studentSection(ctx) {
  const { prisma, me, now, jsonAsText, classes } = ctx;
  const out = emptySection();
  const classIds = classes.map((c) => c.id);
  const classById = new Map(classes.map((c) => [c.id, c]));

  const [boards, classBoards] = await Promise.all([
    prisma.proposalBoard.findMany({
      where: studentBoardWhere(
        now,
        { usedInClassId: { in: classIds } },
        { OR: [{ authorId: me }, { collaborators: { some: { id: me } } }] }
      ),
      select: BOARD_SELECT,
      orderBy: { updatedAt: "desc" },
    }),
    // Classmates' boards, for peer feedback the student can give.
    prisma.proposalBoard.findMany({
      where: studentBoardWhere(
        now,
        { usedInClassId: { in: classIds } },
        { NOT: { OR: [{ authorId: me }, { collaborators: { some: { id: me } } }] } }
      ),
      select: BOARD_SELECT,
    }),
  ]);

  const boardIds = boards.map((b) => b.id);
  const submittedAt = await lastSubmissions(prisma, boardIds);

  // Where each of the student's projects is; main projects first.
  const shown = [...boards].sort((a, b) => Number(b.isMain) - Number(a.isMain));
  const mainBoards = shown.filter((b) => b.isMain);
  for (const board of (mainBoards.length ? mainBoards : shown).slice(0, 3)) {
    const { stage, waitingFor } = boardStage(board, jsonAsText);
    const klass = classById.get(board.usedInClassId);
    out.pipelines.push({
      kind: "myProject",
      stages: BOARD_STAGES,
      current: stage,
      waitingFor,
      title: board.title,
      className: klass?.title || "",
      target: { type: "board", id: board.id },
    });
    if (waitingFor) {
      out.waiting.push({
        kind: "boardSubmitted",
        milestone: waitingFor,
        title: board.title,
        since: iso(submittedAt.get(`${board.id}:${waitingFor}`)),
        target: { type: "board", id: board.id },
      });
    }
  }

  // Peer feedback open on classmates' boards that the student has not given.
  const openForPeers = classBoards.filter(
    (board) => milestoneState(board, "peer_review", jsonAsText).open
  );
  if (openForPeers.length) {
    const reviewed = await prisma.review.findMany({
      where: { authorId: me, proposalId: { in: openForPeers.map((b) => b.id) } },
      select: { proposalId: true },
    });
    const done = new Set(reviewed.map((r) => r.proposalId));
    const toReview = openForPeers.filter((b) => !done.has(b.id));
    if (toReview.length) {
      out.needs.push({
        kind: "peerFeedbackToGive",
        priority: 1,
        count: toReview.length,
        target: {
          type: "reviewList",
          milestone: "peer_review",
          classId: toReview[0].usedInClassId,
        },
      });
    }
  }

  // New feedback on the student's boards from someone else.
  const reviews = boardIds.length
    ? await prisma.review.findMany({
        where: {
          proposalId: { in: boardIds },
          createdAt: { gte: daysAgo(now, RECENT_DAYS) },
          NOT: { authorId: me },
        },
        select: { proposalId: true, createdAt: true },
      })
    : [];
  const feedbackByBoard = new Map();
  for (const review of reviews) {
    const entry = feedbackByBoard.get(review.proposalId) || { count: 0, at: null };
    entry.count += 1;
    if (!entry.at || review.createdAt > entry.at) entry.at = review.createdAt;
    feedbackByBoard.set(review.proposalId, entry);
  }
  for (const board of boards) {
    const feedback = feedbackByBoard.get(board.id);
    if (!feedback) continue;
    out.needs.push({
      kind: "feedbackReceived",
      priority: 1,
      count: feedback.count,
      title: board.title,
      since: iso(feedback.at),
      target: { type: "board", id: board.id },
    });
    out.activity.push({
      kind: "feedback",
      count: feedback.count,
      title: board.title,
      at: iso(feedback.at),
      target: { type: "board", id: board.id },
    });
  }

  // Published assignments in the student's classes without their homework.
  const assignments = await prisma.assignment.findMany({
    where: {
      public: true,
      isTemplate: false,
      classes: { some: { id: { in: classIds } } },
      createdAt: { gte: daysAgo(now, ASSIGNMENT_DAYS) },
    },
    select: {
      id: true,
      title: true,
      createdAt: true,
      classes: { where: { id: { in: classIds } }, select: { code: true }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
  let openAssignments = [];
  if (assignments.length) {
    const homework = await prisma.homework.findMany({
      where: { authorId: me, assignmentId: { in: assignments.map((a) => a.id) } },
      select: { assignmentId: true },
    });
    const started = new Set(homework.map((h) => h.assignmentId));
    openAssignments = assignments.filter((a) => !started.has(a.id));
  }
  if (openAssignments.length) {
    const first = openAssignments[0];
    out.needs.push({
      kind: "assignmentsOpen",
      priority: 2,
      count: openAssignments.length,
      title: first.title,
      target: { type: "studentClass", code: first.classes[0]?.code, page: "assignments" },
    });
  }

  // Connect rounds open for preferences that the student has not submitted.
  const rounds = await prisma.connectRound.findMany({
    where: {
      status: "preferences_open",
      classNetwork: { classes: { some: { id: { in: classIds } } } },
      preferences: { none: { submitterId: me, status: "submitted" } },
    },
    select: {
      id: true,
      title: true,
      closeAt: true,
      classNetwork: {
        select: { classes: { where: { id: { in: classIds } }, select: { code: true }, take: 1 } },
      },
    },
  });
  for (const round of rounds) {
    const closesSoon =
      !!round.closeAt &&
      new Date(round.closeAt).getTime() - now.getTime() <= URGENT_WAIT_DAYS * DAY_MS;
    out.needs.push({
      kind: "connectRank",
      priority: closesSoon ? 0 : 1,
      title: round.title,
      due: iso(round.closeAt),
      target: {
        type: "studentRound",
        code: round.classNetwork?.classes?.[0]?.code,
        roundId: round.id,
      },
    });
  }

  // Teammates' submissions.
  const logs = await recentSubmissions(prisma, boardIds, daysAgo(now, RECENT_DAYS), me);
  out.activity.push(...logs.map(submissionActivity));

  out.areas.push(
    { kind: "studentClasses", count: classes.length, target: { type: "studentClasses" } },
    { kind: "myProjects", count: boards.length, target: { type: "develop", page: "projects" } },
    {
      kind: "assignments",
      count: openAssignments.length,
      target: classes.length === 1
        ? { type: "studentClass", code: classes[0].code, page: "assignments" }
        : { type: "studentClasses" },
    }
  );
  return out;
}

// ------------------------------------------------------ teacher and mentor

async function staffSection(ctx) {
  const { prisma, me, now, jsonAsText, classes } = ctx;
  const out = emptySection();
  const classIds = classes.map((c) => c.id);
  const classById = new Map(classes.map((c) => [c.id, c]));

  const boards = await prisma.proposalBoard.findMany({
    where: studentBoardWhere(now, { usedInClassId: { in: classIds } }),
    select: BOARD_SELECT,
  });
  const boardIds = boards.map((b) => b.id);

  // Last change on each board: the board itself or any of its cards.
  const sections = boardIds.length
    ? await prisma.proposalSection.findMany({
        where: { boardId: { in: boardIds } },
        select: { id: true, boardId: true },
      })
    : [];
  const cardTimes = sections.length
    ? await prisma.proposalCard.groupBy({
        by: ["sectionId"],
        where: { sectionId: { in: sections.map((s) => s.id) } },
        _max: { updatedAt: true },
      })
    : [];
  const boardOfSection = new Map(sections.map((s) => [s.id, s.boardId]));
  // Boards never written since creation have no updatedAt.
  const lastChange = new Map(boards.map((b) => [b.id, b.updatedAt || b.createdAt]));
  for (const row of cardTimes) {
    const boardId = boardOfSection.get(row.sectionId);
    const at = row._max?.updatedAt;
    if (boardId && at && (!lastChange.get(boardId) || at > lastChange.get(boardId))) {
      lastChange.set(boardId, at);
    }
  }

  const submittedAt = await lastSubmissions(prisma, boardIds);
  const staged = boards.map((board) => {
    const { stage, waitingFor } = boardStage(board, jsonAsText);
    const inactive =
      !waitingFor && stage !== "done" && olderThan(lastChange.get(board.id), now, INACTIVE_DAYS);
    return { board, stage, waitingFor, inactive };
  });

  out.pipelines.push({
    kind: "classProjects",
    stages: BOARD_STAGES,
    total: boards.length,
    classCount: classes.length,
    counts: countStages(
      BOARD_STAGES,
      staged,
      (s) => s.stage,
      (s) => !!s.waitingFor || s.inactive
    ),
  });

  // Submissions waiting for the teaching team, one item per milestone.
  const waitingByMilestone = new Map();
  for (const s of staged) {
    if (!s.waitingFor) continue;
    const list = waitingByMilestone.get(s.waitingFor) || [];
    list.push(s);
    waitingByMilestone.set(s.waitingFor, list);
  }
  for (const [milestone, list] of waitingByMilestone) {
    const times = list
      .map((s) => submittedAt.get(`${s.board.id}:${milestone}`))
      .filter(Boolean)
      .sort((a, b) => a - b);
    const oldest = times[0] || null;
    const classIdsHere = [...new Set(list.map((s) => s.board.usedInClassId))];
    const only = classIdsHere.length === 1 ? classById.get(classIdsHere[0]) : null;
    out.needs.push({
      kind: "boardsSubmitted",
      priority: oldest && olderThan(oldest, now, URGENT_WAIT_DAYS) ? 0 : 1,
      count: list.length,
      milestone,
      classCount: classIdsHere.length,
      title: only?.title || "",
      since: iso(oldest),
      target: only
        ? { type: "staffClass", code: only.code, page: "dashboard", steps: milestone }
        : { type: "staffClasses" },
    });
  }

  const inactive = staged.filter((s) => s.inactive);
  if (inactive.length) {
    const classIdsHere = [...new Set(inactive.map((s) => s.board.usedInClassId))];
    const only = classIdsHere.length === 1 ? classById.get(classIdsHere[0]) : null;
    out.needs.push({
      kind: "inactiveProjects",
      priority: 1,
      count: inactive.length,
      days: INACTIVE_DAYS,
      title: only?.title || "",
      target: only
        ? { type: "staffClass", code: only.code, page: "dashboard" }
        : { type: "staffClasses" },
    });
  }

  // Consent protocols submitted to this teaching team (mentors do not review).
  const teachingIds = classes.filter((c) => c.teaches).map((c) => c.id);
  if (teachingIds.length) {
    const consents = await prisma.consent.findMany({
      where: { classId: { in: teachingIds } },
      select: { id: true, code: true, title: true, settings: true, updatedAt: true },
    });
    const submitted = consents.filter(
      (c) => readJson(c.settings, jsonAsText)?.review?.status === "submitted"
    );
    for (const consent of submitted) {
      out.needs.push({
        kind: "consentToReview",
        priority: 0,
        title: consent.title,
        since: iso(consent.updatedAt),
        target: { type: "consent", code: consent.code },
      });
    }
  }

  const logs = await recentSubmissions(prisma, boardIds, daysAgo(now, RECENT_DAYS), me);
  out.activity.push(...logs.map(submissionActivity));

  const students = await prisma.profile.count({
    where: { studentIn: { some: { id: { in: classIds } } } },
  });
  out.areas.push(
    { kind: "staffClasses", count: classes.length, students, target: { type: "staffClasses" } },
    { kind: "classProjects", count: boards.length, target: { type: "staffClasses" } },
    {
      kind: "toReview",
      count: [...waitingByMilestone.values()].reduce((sum, list) => sum + list.length, 0),
      target: { type: "reviewList", milestone: "submitted_as_proposal" },
    }
  );
  return out;
}

// ---------------------------------------------------------------- scientist

async function scientistSection(ctx) {
  const { prisma, me, now, jsonAsText, viewer } = ctx;
  const out = emptySection();
  const hidden = readJson(viewer.studiesInfo, jsonAsText) || {};
  const studies = (
    await prisma.study.findMany({
      where: { OR: [{ authorId: me }, { collaborators: { some: { id: me } } }] },
      select: {
        id: true,
        title: true,
        status: true,
        dataCollectionData: true,
        updatedAt: true,
        authorId: true,
        collaborators: { select: { id: true } },
      },
      orderBy: { updatedAt: "desc" },
    })
  ).filter((study) => !hidden?.[study.id]?.hideInDevelop);
  if (!studies.length) return out;

  out.pipelines.push({
    kind: "studies",
    stages: STUDY_STAGES,
    total: studies.length,
    counts: countStages(
      STUDY_STAGES,
      studies,
      (s) => STUDY_STAGE_BY_STATUS[s.status] || "working",
      (s) => s.status === "REVIEWED" || isTestLabelled(s)
    ),
  });

  for (const study of studies) {
    const target = { type: "study", id: study.id };
    if (study.status === "REVIEWED") {
      out.needs.push({ kind: "studyReviewed", priority: 1, title: study.title, target });
    }
    if (isTestLabelled(study)) {
      out.needs.push({
        kind: "studyTestLabel",
        priority: 1,
        title: study.title,
        target: { ...target, tab: "collect" },
      });
    }
    if (["READY_FOR_REVIEW", "IN_REVIEW"].includes(study.status)) {
      out.waiting.push({
        kind: "studyInReview",
        title: study.title,
        since: iso(study.updatedAt),
        target,
      });
    }
  }

  // People who finished taking part this week, team excluded.
  const studyIds = studies.map((s) => s.id);
  const teams = new Map(
    studies.map((s) => [s.id, new Set([s.authorId, ...s.collaborators.map((c) => c.id)])])
  );
  const runs = await prisma.dataset.findMany({
    where: {
      studyId: { in: studyIds },
      isCompleted: true,
      completedAt: { gte: daysAgo(now, PARTICIPATION_DAYS) },
    },
    select: { studyId: true, profileId: true, guestId: true, completedAt: true },
    take: 20000,
  });
  const people = new Map();
  for (const run of runs) {
    if (run.profileId && teams.get(run.studyId)?.has(run.profileId)) continue;
    const person = run.profileId ? `p:${run.profileId}` : run.guestId ? `g:${run.guestId}` : null;
    if (!person) continue;
    const entry = people.get(run.studyId) || { people: new Set(), at: null };
    entry.people.add(person);
    if (!entry.at || run.completedAt > entry.at) entry.at = run.completedAt;
    people.set(run.studyId, entry);
  }
  let participants = 0;
  for (const study of studies) {
    const entry = people.get(study.id);
    if (!entry) continue;
    participants += entry.people.size;
    out.activity.push({
      kind: "participants",
      count: entry.people.size,
      title: study.title,
      at: iso(entry.at),
      target: { type: "study", id: study.id, tab: "collect" },
    });
  }

  out.areas.push(
    {
      kind: "studies",
      count: studies.length,
      collecting: studies.filter((s) => s.status === "COLLECTING_DATA").length,
      target: { type: "develop", page: "studies" },
    },
    { kind: "participants", count: participants, days: PARTICIPATION_DAYS, target: { type: "develop", page: "studies" } }
  );
  return out;
}

// A study collecting data while still labelling what it collects as testing.
function isTestLabelled(study) {
  return study.status === "COLLECTING_DATA" && study.dataCollectionData === "TESTING";
}

// ------------------------------------------------------------------ sponsor

async function sponsorSection(ctx) {
  const { prisma, me } = ctx;
  const out = emptySection();
  const opportunities = await prisma.opportunity.findMany({
    where: {
      status: { not: "archived" },
      OR: [{ mentorId: me }, { sponsors: { some: { id: me } } }],
    },
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
      reviewNotes: { where: { readBy: { none: { id: me } } }, select: { id: true } },
      matches: { where: { status: "active" }, select: { id: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  if (!opportunities.length) return out;

  out.pipelines.push({
    kind: "opportunities",
    stages: OPPORTUNITY_STAGES,
    total: opportunities.length,
    counts: countStages(
      OPPORTUNITY_STAGES,
      opportunities,
      (o) => OPPORTUNITY_STAGE_BY_STATUS[o.status] || "draft",
      (o) => o.status === "returned"
    ),
  });

  for (const opportunity of opportunities) {
    const target = { type: "sponsorOpportunity", id: opportunity.id };
    if (opportunity.status === "returned") {
      out.needs.push({
        kind: "opportunityReturned",
        priority: 0,
        title: opportunity.title,
        count: opportunity.reviewNotes.length,
        since: iso(opportunity.updatedAt),
        target,
      });
    } else if (opportunity.status === "draft") {
      out.needs.push({ kind: "opportunityDraft", priority: 2, title: opportunity.title, target });
    } else if (opportunity.status === "pending_review") {
      out.waiting.push({
        kind: "opportunityInReview",
        title: opportunity.title,
        since: iso(opportunity.updatedAt),
        target,
      });
    }
  }

  out.areas.push(
    {
      kind: "opportunities",
      count: opportunities.length,
      published: opportunities.filter((o) => o.status === "published").length,
      target: { type: "sponsorOpportunities" },
    },
    {
      kind: "matches",
      count: opportunities.reduce((sum, o) => sum + o.matches.length, 0),
      target: { type: "sponsorOpportunities" },
    }
  );
  return out;
}

// -------------------------------------------------------------------- admin

async function adminSection(ctx) {
  const { prisma, now, jsonAsText } = ctx;
  const out = emptySection();

  const boards = await prisma.proposalBoard.findMany({
    where: studentBoardWhere(now, { usedInClassId: { not: null } }),
    select: BOARD_SELECT,
  });
  const staged = boards.map((board) => boardStage(board, jsonAsText));
  out.pipelines.push({
    kind: "platform",
    stages: BOARD_STAGES,
    total: boards.length,
    counts: countStages(BOARD_STAGES, staged, (s) => s.stage, (s) => !!s.waitingFor),
  });

  const [pending, ticketsOpen, ticketsNew, ticketsHigh, newAccounts, submissions] =
    await Promise.all([
      prisma.opportunity.findMany({
        where: { status: "pending_review" },
        select: { updatedAt: true },
        orderBy: { updatedAt: "asc" },
      }),
      prisma.ticket.count({ where: { status: { in: ["OPEN", "ACCEPTED", "IN_PROGRESS"] } } }),
      prisma.ticket.count({ where: { status: "OPEN" } }),
      prisma.ticket.count({
        where: { status: { in: ["OPEN", "ACCEPTED", "IN_PROGRESS"] }, priority: "HIGH" },
      }),
      prisma.profile.count({ where: { dateCreated: { gte: daysAgo(now, PARTICIPATION_DAYS) } } }),
      prisma.log.count({
        where: {
          event: { in: Object.keys(SUBMIT_EVENTS) },
          createdAt: { gte: daysAgo(now, PARTICIPATION_DAYS) },
        },
      }),
    ]);

  if (pending.length) {
    const oldest = pending[0].updatedAt;
    out.needs.push({
      kind: "opportunitiesToReview",
      priority: olderThan(oldest, now, 7) ? 0 : 1,
      count: pending.length,
      since: iso(oldest),
      target: { type: "reviewQueue" },
    });
  }
  if (ticketsHigh) {
    out.needs.push({ kind: "ticketsHigh", priority: 0, count: ticketsHigh, target: { type: "tickets" } });
  }
  if (ticketsNew) {
    out.needs.push({ kind: "ticketsNew", priority: 1, count: ticketsNew, target: { type: "tickets" } });
  }
  if (newAccounts) {
    out.activity.push({ kind: "newAccounts", count: newAccounts, days: PARTICIPATION_DAYS, at: iso(now) });
  }
  if (submissions) {
    out.activity.push({ kind: "platformSubmissions", count: submissions, days: PARTICIPATION_DAYS, at: iso(now) });
  }

  out.areas.push(
    { kind: "tickets", count: ticketsOpen, target: { type: "tickets" } },
    { kind: "opportunitiesToReview", count: pending.length, target: { type: "reviewQueue" } },
    { kind: "newAccounts", count: newAccounts, days: PARTICIPATION_DAYS, target: { type: "management", page: "users" } },
    { kind: "activeProjects", count: boards.length, target: { type: "management", page: "classes" } }
  );
  return out;
}

// ------------------------------------------------------------- everyone

/** Tasks someone shared with the caller that they have not answered. */
async function sharedTasksSection(ctx) {
  const { prisma, me } = ctx;
  const out = emptySection();
  const count = await prisma.taskShareInvite.count({
    where: {
      status: "active",
      recipients: { some: { id: me } },
      acceptedBy: { none: { id: me } },
      declinedBy: { none: { id: me } },
      NOT: { senderId: me },
    },
  });
  if (count) {
    out.needs.push({ kind: "taskShares", priority: 1, count, target: { type: "tasksShared" } });
  }
  return out;
}

// ------------------------------------------------------------------- entry

const has = (names, ...wanted) => wanted.some((name) => names.includes(name));

/**
 * The overview for the signed-in caller. `now` is injectable for tests.
 * Each section is computed on its own; one that fails is left out and named
 * in `unavailable`, so one bad query never blanks the page.
 */
async function loadDashboardOverview(context, { jsonAsText = false, now = new Date() } = {}) {
  const me = context.session?.itemId ? String(context.session.itemId) : null;
  if (!me) throw new Error("You must be signed in.");
  const prisma = context.prisma;

  const viewer = await prisma.profile.findUnique({
    where: { id: me },
    select: {
      id: true,
      username: true,
      studiesInfo: true,
      permissions: { select: { name: true, canManageUsers: true } },
      studentIn: { select: { id: true, code: true, title: true } },
      teacherIn: { select: { id: true, code: true, title: true } },
      teachingTeamIn: { select: { id: true, code: true, title: true } },
      mentorIn: { select: { id: true, code: true, title: true } },
    },
  });
  if (!viewer) throw new Error("You must be signed in.");

  const names = viewer.permissions.map((p) => p.name);
  const staffClasses = new Map();
  for (const klass of [...viewer.teacherIn, ...viewer.teachingTeamIn]) {
    staffClasses.set(klass.id, { ...klass, teaches: true });
  }
  for (const klass of viewer.mentorIn) {
    if (!staffClasses.has(klass.id)) staffClasses.set(klass.id, { ...klass, teaches: false });
  }

  const roles = {
    student: viewer.studentIn.length > 0,
    staff: staffClasses.size > 0,
    scientist: has(names, "SCIENTIST", "RESEARCHER"),
    sponsor: has(names, "SPONSOR"),
    admin: has(names, "ADMIN") || viewer.permissions.some((p) => p.canManageUsers),
  };
  // Whether the staff role is teaching (any class they create or co-teach)
  // or only mentoring, for the role switcher's label.
  const staffKind = [...staffClasses.values()].some((c) => c.teaches) ? "teacher" : "mentor";

  const base = { prisma, me, now, jsonAsText, viewer };
  // [role, section]: every item a section returns is tagged with its role so
  // the page can show one role at a time; "everyone" items show in each.
  const jobs = [["everyone", () => sharedTasksSection(base)]];
  if (roles.student) jobs.push(["student", () => studentSection({ ...base, classes: viewer.studentIn })]);
  if (roles.staff) jobs.push(["staff", () => staffSection({ ...base, classes: [...staffClasses.values()] })]);
  if (roles.scientist) jobs.push(["scientist", () => scientistSection(base)]);
  if (roles.sponsor) jobs.push(["sponsor", () => sponsorSection(base)]);
  if (roles.admin) jobs.push(["admin", () => adminSection(base)]);

  const results = await Promise.allSettled(jobs.map(([, run]) => run()));
  const overview = {
    ...emptySection(),
    roles,
    staffKind,
    // Permission names, so the page can point a teacher without a class or
    // a scientist without a study to where they start.
    permissions: names,
    unavailable: [],
    generatedAt: iso(now),
  };
  results.forEach((result, i) => {
    const name = jobs[i][0];
    if (result.status === "rejected") {
      console.error(`dashboardOverview: section ${name} failed`, result.reason);
      overview.unavailable.push(name);
      return;
    }
    for (const key of ["pipelines", "needs", "waiting", "activity", "areas"]) {
      overview[key].push(...result.value[key].map((item) => ({ ...item, role: name })));
    }
  });
  overview.needs.sort(byPriority);
  overview.waiting.sort(byPriority);
  // Enough activity for each role to fill its own view.
  overview.activity = overview.activity.sort(byRecent).slice(0, MAX_ACTIVITY * jobs.length);
  return overview;
}

module.exports = {
  BOARD_STAGES,
  STUDY_STAGES,
  OPPORTUNITY_STAGES,
  milestoneState,
  boardStage,
  countStages,
  loadDashboardOverview,
};
