// Project boards for a teacher's class dashboard, with the sections, cards,
// collaborators, study and reviews the dashboard reads.
//
// Through the regular API, Keystone resolved every relationship of every board
// on its own: each board's sections, each section's cards, the collaborators,
// the study and its collaborators, the reviews and each review's milestone.
// That was about 1,400 database queries per view for a class with many boards,
// and in Nov 2026 repeated views held the connection pool long enough for
// other users' requests to time out. Here the viewer passes one check (they
// may read the class) and Prisma loads the boards with one query per
// relation, however many boards the class has.
//
// Everything returned is readable through the regular API by any signed-in
// user: boards, sections, cards, studies, milestones and usernames are open,
// and reviews need a session. The check only narrows who may ask.

const {
  runIsDone,
  runCountsAsData,
  summaryTokensForStudies,
} = require("./runInclusion");

const PROFILE_SELECT = { select: { id: true, username: true } };

const BOARD_SELECT = {
  id: true,
  title: true,
  isMain: true,
  sections: {
    select: {
      id: true,
      cards: { select: { id: true, type: true, settings: true } },
    },
  },
  milestoneStatus: true,
  submitProposalStatus: true,
  submitProposalOpenForComments: true,
  peerFeedbackStatus: true,
  peerFeedbackOpenForComments: true,
  projectReportStatus: true,
  projectReportOpenForComments: true,
  usedInClassId: true,
  clonedFromId: true,
  author: PROFILE_SELECT,
  collaborators: PROFILE_SELECT,
  study: {
    select: {
      id: true,
      title: true,
      status: true,
      collaborators: PROFILE_SELECT,
      dataCollectionStatus: true,
      dataCollectionOpenForParticipation: true,
    },
  },
  reviews: { select: { stage: true, milestone: { select: { key: true } } } },
};

const DENIED = "You do not have access to this class.";

// JSON fields as Keystone returns them: SQLite stores them as text, which
// Keystone parses (null when it is not valid JSON); Postgres returns JSON.
function readJson(value, jsonAsText) {
  if (!jsonAsText || value === null || value === undefined) return value ?? null;
  try {
    return JSON.parse(value);
  } catch (err) {
    return null;
  }
}

const idRef = (id) => (id ? { id } : null);

// The shape CLASS_DASHBOARD_PROJECTS_QUERY used to return for each board.
function toProjectOutput(board, jsonAsText) {
  const { study } = board;
  return {
    id: board.id,
    title: board.title,
    isMain: board.isMain,
    sections: board.sections.map((section) => ({
      id: section.id,
      cards: section.cards.map((card) => ({
        id: card.id,
        type: card.type,
        settings: readJson(card.settings, jsonAsText),
      })),
    })),
    milestoneStatus: readJson(board.milestoneStatus, jsonAsText),
    submitProposalStatus: board.submitProposalStatus,
    submitProposalOpenForComments: board.submitProposalOpenForComments,
    peerFeedbackStatus: board.peerFeedbackStatus,
    peerFeedbackOpenForComments: board.peerFeedbackOpenForComments,
    projectReportStatus: board.projectReportStatus,
    projectReportOpenForComments: board.projectReportOpenForComments,
    usedInClass: idRef(board.usedInClassId),
    clonedFrom: idRef(board.clonedFromId),
    author: board.author || null,
    collaborators: board.collaborators,
    study: study
      ? {
          id: study.id,
          title: study.title,
          status: study.status,
          collaborators: study.collaborators,
          dataCollectionStatus: study.dataCollectionStatus,
          dataCollectionOpenForParticipation:
            study.dataCollectionOpenForParticipation,
        }
      : null,
    reviews: board.reviews.map((review) => ({
      stage: review.stage,
      milestone: review.milestone ? { key: review.milestone.key } : null,
    })),
  };
}

// `context` must be the caller's (not sudo): the class check runs with their
// access. Returns the class id as a string.
async function assertCanReadClass(context, classId) {
  if (!context.session?.itemId || !classId) throw new Error(DENIED);
  const id = String(classId);
  const readable = await context.db.Class.count({
    where: { id: { equals: id } },
  });
  if (!readable) throw new Error(DENIED);
  return id;
}

// `jsonAsText` is true on SQLite (see readJson).
async function loadClassDashboardProjects(context, classId, jsonAsText) {
  const id = await assertCanReadClass(context, classId);
  const boards = await context.prisma.proposalBoard.findMany({
    where: { usedInClassId: id },
    select: BOARD_SELECT,
  });
  return boards.map((board) => toProjectOutput(board, jsonAsText));
}

const STUDY_SELECT = {
  id: true,
  title: true,
  authorId: true,
  classes: { select: { id: true, title: true } },
  collaborators: PROFILE_SELECT,
};

// Who took part in each study, from the runs (datasets) already recorded.
// Only runs that contributed summary data count (lib/runInclusion.js): a
// block someone opened but never finished does not make them a participant.
// Every run keeps the study status it was recorded under. A person — an
// account or a guest — counts as a real participant when they have a
// finished run recorded while the study was collecting data (the rule the
// review pages use) and are not the study's author or a collaborator;
// everyone else with a finished run is a test participant (the team trying
// their own study, or runs before data collection started). `included`
// counts people with a finished run ticked for inclusion on the study's
// Collect page, real or test; `includedReal` and `includedTest` split it, so
// "in data" can be shown next to real without counting the team's ticked
// trial runs. Only totals leave here.
const PARTICIPATION_SELECT = {
  studyId: true,
  profileId: true,
  guestId: true,
  studyStatus: true,
  isIncluded: true,
  token: true,
};

/** The runs of these studies and the tokens that have summary data. */
async function loadParticipationRuns(prisma, studyIds) {
  if (!studyIds.length) return { runs: [], summaryTokens: new Set() };
  const [runs, summaryTokens] = await Promise.all([
    prisma.dataset.findMany({
      where: { studyId: { in: studyIds } },
      select: PARTICIPATION_SELECT,
    }),
    summaryTokensForStudies(prisma, studyIds),
  ]);
  return { runs, summaryTokens };
}

function emptyParticipation() {
  return {
    real: 0,
    realGuests: 0,
    test: 0,
    testGuests: 0,
    included: 0,
    includedReal: 0,
    includedTest: 0,
  };
}

function summarizeParticipation(studies, runs, summaryTokens) {
  const teams = new Map(
    studies.map((study) => [
      study.id,
      new Set(
        [study.authorId, ...study.collaborators.map((c) => c.id)].filter(
          Boolean
        )
      ),
    ])
  );
  // studyId -> person key -> { guest, real, included }
  const people = new Map();
  for (const run of runs) {
    const key = run.profileId
      ? `p:${run.profileId}`
      : run.guestId
      ? `g:${run.guestId}`
      : null;
    if (!run.studyId || !key) continue;
    if (!runIsDone(run, summaryTokens)) continue;
    if (!people.has(run.studyId)) people.set(run.studyId, new Map());
    const byPerson = people.get(run.studyId);
    const person = byPerson.get(key) || {
      guest: !run.profileId,
      real: false,
      included: false,
    };
    const onTeam =
      !!run.profileId && !!teams.get(run.studyId)?.has(run.profileId);
    if (run.studyStatus === "COLLECTING_DATA" && !onTeam) person.real = true;
    if (runCountsAsData(run, summaryTokens)) person.included = true;
    byPerson.set(key, person);
  }
  const totals = new Map();
  for (const [studyId, byPerson] of people) {
    const total = emptyParticipation();
    for (const person of byPerson.values()) {
      if (person.real) {
        total.real += 1;
        if (person.guest) total.realGuests += 1;
      } else {
        total.test += 1;
        if (person.guest) total.testGuests += 1;
      }
      if (person.included) {
        total.included += 1;
        if (person.real) total.includedReal += 1;
        else total.includedTest += 1;
      }
    }
    totals.set(studyId, total);
  }
  return totals;
}

// The class's studies, in the shape CLASS_DASHBOARD_STUDIES_QUERY used to
// return. A study's `classes` lists only the classes the caller may read, as
// the Class read filter did when Keystone resolved it per study; here that
// filter runs once for all of them. Anyone who may read the class may call
// this, students included, so only the class's staff (creator, teaching team,
// mentors) and admins get test and inclusion numbers; everyone else gets
// { real, realGuests }, as in loadStudiesParticipation.
async function loadClassDashboardStudies(context, classId, { isAdmin = false } = {}) {
  const id = await assertCanReadClass(context, classId);
  const studies = await context.prisma.study.findMany({
    where: { classes: { some: { id } } },
    select: STUDY_SELECT,
  });
  const classIds = [
    ...new Set(studies.flatMap((study) => study.classes.map((c) => c.id))),
  ];
  const readable = classIds.length
    ? await context.db.Class.findMany({ where: { id: { in: classIds } } })
    : [];
  const readableIds = new Set(readable.map((item) => String(item.id)));
  const { runs, summaryTokens } = await loadParticipationRuns(
    context.prisma,
    studies.map((study) => study.id)
  );
  const participation = summarizeParticipation(studies, runs, summaryTokens);
  const staff = isAdmin || (await isClassStaff(context, id));
  return studies.map((study) => {
    const totals = participation.get(study.id) || emptyParticipation();
    return {
      id: study.id,
      title: study.title,
      classes: study.classes.filter((item) => readableIds.has(item.id)),
      collaborators: study.collaborators,
      participation: staff ? totals : realOnly(totals),
    };
  });
}

// Whether the signed-in caller created, co-teaches or mentors the class.
async function isClassStaff(context, classId) {
  const id = String(context.session.itemId);
  const count = await context.prisma.class.count({
    where: {
      id: classId,
      OR: [
        { creator: { id } },
        { teachingTeam: { some: { id } } },
        { mentors: { some: { id } } },
      ],
    },
  });
  return count > 0;
}

function realOnly({ real, realGuests }) {
  return { real, realGuests };
}

// Participation totals for studies listed outside the teacher dashboard (the
// Feedback Center's Data Collection tab). Only the studies the caller may read
// are counted; their runs are then read without the Dataset read filter, which
// would otherwise limit a student to their own runs. Only totals leave the
// server, and only class staff see test numbers: for a study linked to a class
// the caller teaches, co-teaches or mentors (or for admins) the totals are the
// full { real, realGuests, test, testGuests, included, includedReal,
// includedTest }; everyone else gets
// { real, realGuests }.
// Returns { studies: { [studyId]: totals }, skipped, limit }: at most
// MAX_PARTICIPATION_STUDIES studies are counted per request, and `skipped`
// says how many ids beyond that got no totals, so the page can say so rather
// than show them as 0.
const MAX_PARTICIPATION_STUDIES = 1000;

// Of `studyIds`, those linked to a class `profileId` creates, co-teaches or
// mentors.
async function staffStudyIds(context, profileId, studyIds) {
  const id = profileId;
  const studies = await context.prisma.study.findMany({
    where: {
      id: { in: studyIds },
      classes: {
        some: {
          OR: [
            { creator: { id } },
            { teachingTeam: { some: { id } } },
            { mentors: { some: { id } } },
          ],
        },
      },
    },
    select: { id: true },
  });
  return new Set(studies.map((study) => study.id));
}


async function loadStudiesParticipation(context, studyIds, { isAdmin = false } = {}) {
  if (!context.session?.itemId) throw new Error("You must be signed in.");
  const unique = [...new Set((studyIds || []).map(String))];
  const ids = unique.slice(0, MAX_PARTICIPATION_STUDIES);
  const skipped = unique.length - ids.length;
  const result = { studies: {}, skipped, limit: MAX_PARTICIPATION_STUDIES };
  if (skipped) {
    console.warn(
      `studiesParticipation: ${unique.length} studies requested, only the first ${MAX_PARTICIPATION_STUDIES} counted (${skipped} skipped).`
    );
  }
  if (!ids.length) return result;
  const readable = await context.db.Study.findMany({
    where: { id: { in: ids } },
  });
  const readableIds = readable.map((study) => String(study.id));
  if (!readableIds.length) return result;
  const studies = await context.prisma.study.findMany({
    where: { id: { in: readableIds } },
    select: { id: true, authorId: true, collaborators: { select: { id: true } } },
  });
  const { runs, summaryTokens } = await loadParticipationRuns(
    context.prisma,
    readableIds
  );
  const participation = summarizeParticipation(studies, runs, summaryTokens);
  const staffOf = isAdmin
    ? new Set(readableIds)
    : await staffStudyIds(context, String(context.session.itemId), readableIds);
  result.studies = Object.fromEntries(
    readableIds.map((id) => {
      const totals = participation.get(id) || emptyParticipation();
      return [id, staffOf.has(id) ? totals : realOnly(totals)];
    })
  );
  return result;
}

module.exports = {
  MAX_PARTICIPATION_STUDIES,
  BOARD_SELECT,
  STUDY_SELECT,
  readJson,
  toProjectOutput,
  loadClassDashboardProjects,
  loadClassDashboardStudies,
  loadStudiesParticipation,
};
