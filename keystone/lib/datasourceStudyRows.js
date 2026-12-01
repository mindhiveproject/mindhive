// The participant rows behind a study dataset (dataOrigin STUDY or TEMPLATE),
// served through the dataset rather than through the study's results. Whoever
// may read the dataset (lib/datasourceAccess.js) gets its rows: the study's
// researchers, but also a class the teacher shared it with, or everyone when
// an admin made it public. Those viewers cannot read the study's results
// directly, so the rows are read as sudo here and cut down to what the Data
// Journal table needs: included runs only, public participant ids, no
// internal profile ids or participant info.

const { runCountsAsData, runIsDone } = require("./runInclusion");

const STUDY_ORIGINS = ["STUDY", "TEMPLATE"];

/** A participant's id as the table shows it, never the internal profile id. */
function publicParticipant(person) {
  if (!person) return null;
  return {
    publicId: person.publicId || null,
    publicReadableId: person.publicReadableId || null,
  };
}

/** One SummaryResult reduced to the fields the journal table reads. */
function shapeSummaryRow(row) {
  const user = row?.user
    ? {
        ...publicParticipant(row.user),
        studentIn: (row.user.studentIn || [])
          .map((c) => (c?.code ? { code: c.code } : null))
          .filter(Boolean),
      }
    : null;
  return {
    metadataId: row?.metadataId || null,
    testVersion: row?.testVersion || null,
    type: row?.type || null,
    user,
    guest: publicParticipant(row?.guest),
    task: { title: row?.task?.title || "" },
    data: row?.data ?? {},
  };
}

/** One StudyDataSourceRecord reduced to its join key and aggregates. */
function shapeDataSourceRecord(record) {
  return {
    profile: record?.profile?.publicId
      ? { publicId: record.profile.publicId }
      : null,
    guest: record?.guest?.publicId ? { publicId: record.guest.publicId } : null,
    steps: record?.steps ?? [],
  };
}

/**
 * Class codes of each participant, looked up once for all of them. Asking for
 * `user { studentIn { code } }` on every SummaryResult would run one class
 * query per row (Keystone does not batch to-many relations), thousands for a
 * large study.
 * @returns {Promise<Map<string, Array<{ code: string }>>>}
 */
async function classCodesByProfile(context, profileIds) {
  const byProfile = new Map();
  const ids = [...new Set(profileIds.filter(Boolean))];
  if (!ids.length) return byProfile;
  const profiles = await context.prisma.profile.findMany({
    where: { id: { in: ids } },
    select: { id: true, studentIn: { select: { code: true } } },
  });
  for (const profile of profiles) {
    byProfile.set(profile.id, profile.studentIn || []);
  }
  return byProfile;
}

/**
 * Totals for the dataset view's banner, from every run of the study:
 *   participants          people with at least one block counted as data
 *   includedBlocks        blocks counted as data (ticked, with summary data)
 *   excludedBlocks        finished blocks nobody ticked
 *   unfinishedTicked      ticked blocks without summary data (never counted)
 *   participantsWithGaps  counted people with fewer distinct tasks than the
 *                         person with the most (their missing ones show as NA).
 *                         Compared by count, not by task, so participants in
 *                         different conditions of the flow are not flagged.
 */
function countRuns(runs, summaryTokens) {
  const person = (run) =>
    run.profileId ? `p:${run.profileId}` : run.guestId ? `g:${run.guestId}` : null;
  const counted = runs.filter((run) => runCountsAsData(run, summaryTokens));
  // Tasks each person has data for; a repeated block counts once.
  const tasksByPerson = new Map();
  for (const run of counted) {
    const key = person(run);
    if (!key) continue;
    if (!tasksByPerson.has(key)) tasksByPerson.set(key, new Set());
    tasksByPerson.get(key).add(run.taskId || run.token);
  }
  const most = Math.max(0, ...[...tasksByPerson.values()].map((t) => t.size));
  return {
    participants: tasksByPerson.size,
    includedBlocks: counted.length,
    excludedBlocks: runs.filter(
      (run) => !run.isIncluded && runIsDone(run, summaryTokens)
    ).length,
    unfinishedTicked: runs.filter(
      (run) => run.isIncluded && !runIsDone(run, summaryTokens)
    ).length,
    participantsWithGaps: [...tasksByPerson.values()].filter(
      (tasks) => tasks.size < most
    ).length,
  };
}

/**
 * The rows of a study dataset, or null when the caller cannot read the
 * dataset or it does not read a study.
 *   { flow, includedCount, counts, summaryResults, dataSourceRecords }
 */
async function loadDatasourceStudyRows(context, datasourceId) {
  if (!context?.session?.itemId || !datasourceId) return null;

  // Read as the caller: the dataset read rule decides.
  const datasource = await context.query.Datasource.findOne({
    where: { id: String(datasourceId) },
    query: "id dataOrigin study { id }",
  });
  const studyId = datasource?.study?.id;
  if (!studyId || !STUDY_ORIGINS.includes(datasource.dataOrigin)) return null;

  const sudo = context.sudo();
  const study = await sudo.query.Study.findOne({
    where: { id: studyId },
    query: `
      id
      flow
      dataSourceRecords {
        profile { publicId }
        guest { publicId }
        steps
      }
    `,
  });
  if (!study) return null;

  // What counts as data (lib/runInclusion.js): ticked runs with summary data.
  const [runs, summaryRows] = await Promise.all([
    context.prisma.dataset.findMany({
      where: { studyId },
      select: {
        token: true,
        isIncluded: true,
        profileId: true,
        guestId: true,
        taskId: true,
      },
    }),
    context.prisma.summaryResult.findMany({
      where: { studyId },
      select: { metadataId: true },
    }),
  ]);
  const summaryTokens = new Set(
    summaryRows.map((row) => row.metadataId).filter(Boolean)
  );
  const counts = countRuns(runs, summaryTokens);
  const tokens = runs
    .filter((run) => runCountsAsData(run, summaryTokens))
    .map((run) => run.token);
  const summaryResults = tokens.length
    ? await sudo.query.SummaryResult.findMany({
        where: {
          study: { id: { equals: studyId } },
          metadataId: { in: tokens },
        },
        // oldest first: a participant's first run of a task fills its columns
        // and a repeat goes to "<field>_<subtitle>" (frontend/lib/studyColumnNames.js)
        orderBy: [{ createdAt: "asc" }],
        query: `
          metadataId
          testVersion
          type
          data
          user { id publicId publicReadableId }
          guest { publicId publicReadableId }
          task { title }
        `,
      })
    : [];

  const classCodes = await classCodesByProfile(
    context,
    summaryResults.map((row) => row?.user?.id)
  );
  const withClasses = summaryResults.map((row) =>
    row?.user
      ? {
          ...row,
          user: { ...row.user, studentIn: classCodes.get(row.user.id) || [] },
        }
      : row
  );

  return {
    flow: study.flow ?? null,
    includedCount: tokens.length,
    counts,
    summaryResults: withClasses.map(shapeSummaryRow),
    dataSourceRecords: (study.dataSourceRecords || []).map(
      shapeDataSourceRecord
    ),
  };
}

module.exports = {
  loadDatasourceStudyRows,
  shapeSummaryRow,
  shapeDataSourceRecord,
  countRuns,
};
