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
const {
  BOARD_MILESTONE_SELECT,
  boardMilestones,
  boardProgress,
  globalMilestones,
  milestoneState,
  milestonesForBoards,
  stepOf,
  submissionEvents,
} = require("./boardMilestones");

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
  ...BOARD_MILESTONE_SELECT,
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

// Student boards only: class templates, the copies teachers keep as
// templates and hidden boards are not anyone's project.
// `extra` conditions are ANDed on, so none of them can replace another's OR.
const projectBoardWhere = (...extra) => ({
  AND: [
    { isTemplate: false },
    { isHidden: false },
    { templateForClasses: { none: {} } },
    { templatesForClass: { none: {} } },
    ...extra,
  ],
});

// ...that were created or changed within ACTIVE_DAYS.
const studentBoardWhere = (now, ...extra) =>
  projectBoardWhere(
    {
      OR: [
        { updatedAt: { gte: daysAgo(now, ACTIVE_DAYS) } },
        { createdAt: { gte: daysAgo(now, ACTIVE_DAYS) } },
      ],
    },
    ...extra
  );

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

/**
 * When each board last submitted each milestone, from the Log, keyed
 * `${boardId}:${milestoneKey}`. `events` maps a log event to its milestone
 * (milestonesForBoards); a template's own milestones log their own events.
 */
async function lastSubmissions(prisma, boardIds, events) {
  if (!boardIds.length || !events.size) return new Map();
  const logs = await prisma.log.findMany({
    where: { proposalId: { in: boardIds }, event: { in: [...events.keys()] } },
    select: { proposalId: true, event: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const result = new Map();
  for (const log of logs) {
    const key = `${log.proposalId}:${events.get(log.event).key}`;
    if (!result.has(key)) result.set(key, log.createdAt);
  }
  return result;
}

/** When a board's waiting milestone was submitted: its status entry, else the Log. */
const submittedWhen = (progress, boardId, logged) =>
  progress.submittedAt || logged.get(`${boardId}:${progress.waitingFor?.key}`) || null;

/** Milestone submissions on these boards since `since`, newest first. */
async function recentSubmissions(prisma, boardIds, since, excludeUserId, events) {
  if (!boardIds.length || !events.size) return [];
  return prisma.log.findMany({
    where: {
      proposalId: { in: boardIds },
      event: { in: [...events.keys()] },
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

function submissionActivity(log, events) {
  const milestone = events.get(log.event) || {};
  return {
    kind: "submitted",
    actor: log.user?.username || null,
    milestone: milestone.key || null,
    milestoneTitle: milestone.title || null,
    title: log.proposal?.title || "",
    at: iso(log.createdAt),
    target: { type: "board", id: log.proposal?.id },
  };
}

// ---------------------------------------------------------------- student

/**
 * The class a student works in now: their only class, or the one they chose
 * (Profile.dashboardSettings.studentClassId, set with setDashboardClass).
 * Null when they are in several and have not chosen.
 */
function currentStudentClass(viewer, jsonAsText) {
  const classes = viewer.studentIn || [];
  if (classes.length === 1) return classes[0];
  const chosen = readJson(viewer.dashboardSettings, jsonAsText)?.studentClassId;
  return classes.find((klass) => klass.id === chosen) || null;
}

/**
 * A student's view covers one class and one project in it. With several
 * classes and none chosen, it asks which class first. In the class, the
 * project is the main project (ProposalBoard.isMain, one per student per
 * class), or the only project; otherwise it asks which project is the main
 * one: none is marked, or older data marks several.
 */
async function studentSection(ctx) {
  const { prisma, me, now, jsonAsText, viewer } = ctx;
  const out = emptySection();
  const classOptions = viewer.studentIn.map(({ id, title, code }) => ({ id, title, code }));
  const klass = currentStudentClass(viewer, jsonAsText);
  out.student = { classId: klass?.id || null, classes: classOptions };
  const classesArea = {
    kind: "studentClasses",
    count: classOptions.length,
    target: { type: "studentClasses" },
  };

  if (!klass) {
    out.needs.push({ kind: "chooseClass", priority: -1, options: classOptions });
    out.areas.push(classesArea);
    return out;
  }
  const classIds = [klass.id];
  const mine = { OR: [{ authorId: me }, { collaborators: { some: { id: me } } }] };

  const [boards, classBoards] = await Promise.all([
    // All of the student's boards in the class, however old: the main
    // project may not have changed for a while.
    prisma.proposalBoard.findMany({
      where: projectBoardWhere({ usedInClassId: klass.id }, mine),
      select: BOARD_SELECT,
      orderBy: { updatedAt: "desc" },
    }),
    // Classmates' boards, for peer feedback the student can give.
    prisma.proposalBoard.findMany({
      where: studentBoardWhere(now, { usedInClassId: klass.id }, { NOT: mine }),
      select: BOARD_SELECT,
    }),
  ]);
  const loaded = await milestonesForBoards(prisma, [...boards, ...classBoards]);

  const mains = boards.filter((board) => board.isMain);
  let project = null;
  if (mains.length === 1) [project] = mains;
  else if (!mains.length && boards.length === 1) [project] = boards;
  else if (boards.length) {
    const several = mains.length > 1;
    out.needs.push({
      kind: "chooseProject",
      priority: -1,
      choice: several ? "severalMain" : "noMain",
      title: klass.title,
      options: (several ? mains : boards).map((board) => ({
        id: board.id,
        title: board.title,
        isMain: !!board.isMain,
        changedAt: iso(board.updatedAt || board.createdAt),
      })),
    });
  }
  // Until a project is chosen, feedback and activity cover all of them.
  const focus = project ? [project] : boards;
  const boardIds = focus.map((board) => board.id);
  const submittedAt = await lastSubmissions(prisma, boardIds, loaded.events);

  // The project and its class are always shown: with its milestones as
  // steps, or without steps when its board has no milestone cards.
  if (project) {
    const milestones = boardMilestones(loaded, project.id);
    const progress = milestones.length
      ? boardProgress(project, milestones, jsonAsText)
      : { current: null, waitingFor: null, submittedAt: null };
    const target = { type: "board", id: project.id };
    out.pipelines.push({
      kind: "myProject",
      steps: milestones.map(stepOf),
      current: progress.current,
      waitingFor: progress.waitingFor?.key || null,
      waitingTitle: progress.waitingFor?.title || null,
      title: project.title,
      className: klass.title,
      target,
    });
    if (progress.waitingFor) {
      out.waiting.push({
        kind: "boardSubmitted",
        milestone: progress.waitingFor.key,
        milestoneTitle: progress.waitingFor.title,
        title: project.title,
        since: iso(submittedWhen(progress, project.id, submittedAt)),
        target,
      });
    }
  } else if (!boards.length) {
    // No project in the class yet: say so, and point to their projects.
    out.pipelines.push({
      kind: "myProject",
      steps: [],
      current: null,
      waitingFor: null,
      waitingTitle: null,
      title: null,
      className: klass.title,
      target: { type: "develop", page: "projects" },
    });
  }

  // Classmates' boards open for peer feedback that the student has not given.
  const openForPeers = [];
  for (const board of classBoards) {
    const milestone = boardMilestones(loaded, board.id).find(
      (m) => m.peer && milestoneState(board, m, jsonAsText).open
    );
    if (milestone) openForPeers.push({ board, milestone });
  }
  if (openForPeers.length) {
    const reviewed = await prisma.review.findMany({
      where: { authorId: me, proposalId: { in: openForPeers.map((o) => o.board.id) } },
      select: { proposalId: true },
    });
    const done = new Set(reviewed.map((r) => r.proposalId));
    const toReview = openForPeers.filter((o) => !done.has(o.board.id));
    if (toReview.length) {
      out.needs.push({
        kind: "peerFeedbackToGive",
        priority: 1,
        count: toReview.length,
        target: {
          type: "reviewList",
          milestone: toReview[0].milestone.key,
          classId: klass.id,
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
  for (const board of focus) {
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
  const logs = await recentSubmissions(
    prisma,
    boardIds,
    daysAgo(now, RECENT_DAYS),
    me,
    loaded.events
  );
  out.activity.push(...logs.map((log) => submissionActivity(log, loaded.events)));

  out.areas.push(
    classesArea,
    { kind: "myProjects", count: boards.length, target: { type: "develop", page: "projects" } },
    {
      kind: "assignments",
      count: openAssignments.length,
      target: { type: "studentClass", code: klass.code, page: "assignments" },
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

  // The classes' project boards (templates), as the class dashboard lists
  // them; their milestones are loaded even when no project lists them.
  const classTemplates = await prisma.class.findMany({
    where: { id: { in: classIds } },
    select: { templateProposalId: true, classTemplateBoards: { select: { id: true } } },
  });
  const templateIds = new Set(
    classTemplates
      .flatMap((c) => [c.templateProposalId, ...c.classTemplateBoards.map((b) => b.id)])
      .filter(Boolean)
  );
  const loaded = await milestonesForBoards(prisma, [
    ...boards,
    ...[...templateIds].map((id) => ({ id, clonedFromId: null, _count: { templateMilestones: 1 } })),
  ]);
  const submittedAt = await lastSubmissions(prisma, boardIds, loaded.events);
  const staged = boards.map((board) => {
    const milestones = boardMilestones(loaded, board.id);
    const progress = boardProgress(board, milestones, jsonAsText);
    const waitingFor = progress.waitingFor?.key || null;
    const inactive =
      !waitingFor &&
      progress.current !== "done" &&
      olderThan(lastChange.get(board.id), now, INACTIVE_DAYS);
    // A project made from one of the classes' project boards counts under
    // that board. Others (older, or moved in from another class) count
    // together when they have the same milestones.
    const group = templateIds.has(board.clonedFromId)
      ? `template:${board.clonedFromId}`
      : `steps:${milestones.map((m) => m.key).join(">")}`;
    return { board, progress, waitingFor, inactive, group, milestones };
  });

  // One strip per project board: each has its own milestones.
  const byGroup = new Map();
  for (const item of staged) {
    const list = byGroup.get(item.group) || [];
    list.push(item);
    byGroup.set(item.group, list);
  }
  const strips = [];
  for (const [group, list] of byGroup) {
    const template = group.startsWith("template:")
      ? loaded.sources.get(group.slice("template:".length))
      : null;
    const milestones = template ? template.milestones : list[0].milestones;
    if (!milestones.length) continue;
    const keys = [...milestones.map((m) => m.key), "done"];
    const classIdsHere = [...new Set(list.map((item) => item.board.usedInClassId))];
    const only = classIdsHere.length === 1 ? classById.get(classIdsHere[0]) : null;
    strips.push({
      kind: "classProjects",
      steps: milestones.map(stepOf),
      // Null for projects not made from a project board of their class.
      template: template ? template.title : null,
      total: list.length,
      className: only?.title || "",
      classCount: classIdsHere.length,
      counts: countStages(
        keys,
        list,
        (item) => item.progress.current,
        (item) => !!item.waitingFor || item.inactive
      ),
      target: only ? { type: "staffClass", code: only.code, page: "dashboard" } : null,
    });
  }
  out.pipelines.push(...strips.sort((a, b) => b.total - a.total));

  // Submissions waiting for the teaching team, one item per milestone.
  const waitingByMilestone = new Map();
  for (const item of staged) {
    if (!item.waitingFor) continue;
    const list = waitingByMilestone.get(item.waitingFor) || [];
    list.push(item);
    waitingByMilestone.set(item.waitingFor, list);
  }
  for (const [milestone, list] of waitingByMilestone) {
    const times = list
      .map((item) => submittedWhen(item.progress, item.board.id, submittedAt))
      .filter(Boolean)
      .map((at) => new Date(at))
      .sort((a, b) => a - b);
    const oldest = times[0] || null;
    const classIdsHere = [...new Set(list.map((item) => item.board.usedInClassId))];
    const only = classIdsHere.length === 1 ? classById.get(classIdsHere[0]) : null;
    out.needs.push({
      kind: "boardsSubmitted",
      priority: oldest && olderThan(oldest, now, URGENT_WAIT_DAYS) ? 0 : 1,
      count: list.length,
      milestone,
      milestoneTitle: list[0].progress.waitingFor.title,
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

  const logs = await recentSubmissions(
    prisma,
    boardIds,
    daysAgo(now, RECENT_DAYS),
    me,
    loaded.events
  );
  out.activity.push(...logs.map((log) => submissionActivity(log, loaded.events)));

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
  // Across MindHive, the platform milestones: every template has its own
  // list, so a board at one of a template's own milestones is counted apart.
  const [loaded, platform, events] = await Promise.all([
    milestonesForBoards(prisma, boards),
    globalMilestones(prisma),
    submissionEvents(prisma),
  ]);
  const keys = [...platform.map((m) => m.key), "done"];
  const progress = boards.map((board) =>
    boardProgress(board, boardMilestones(loaded, board.id), jsonAsText)
  );
  out.pipelines.push({
    kind: "platform",
    steps: platform.map(stepOf),
    total: boards.length,
    otherCount: progress.filter((p) => !keys.includes(p.current)).length,
    counts: countStages(keys, progress, (p) => p.current, (p) => !!p.waitingFor),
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
          event: { in: events },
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
      dashboardSettings: true,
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
  if (roles.student) jobs.push(["student", () => studentSection(base)]);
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
    // A student's class and the classes they can switch to.
    student: null,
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
    if (result.value.student) overview.student = result.value.student;
  });
  overview.needs.sort(byPriority);
  overview.waiting.sort(byPriority);
  // Enough activity for each role to fill its own view.
  overview.activity = overview.activity.sort(byRecent).slice(0, MAX_ACTIVITY * jobs.length);
  return overview;
}

module.exports = {
  STUDY_STAGES,
  OPPORTUNITY_STAGES,
  countStages,
  currentStudentClass,
  loadDashboardOverview,
};
