// What counts as data, in one place.
//
// A run is one block a participant did (a Dataset row). It is DONE when it
// contributed summary data: a SummaryResult whose metadataId is the run's
// token. Match by token, not by the Dataset.summaryResult relation, which
// older (lab.js) runs never set. A run COUNTS AS DATA when it is done and
// someone ticked it for inclusion on the Collect page. Nothing here ticks or
// unticks runs: inclusion is always a person's choice.
//
// Every place that counts participants or included data uses these:
// Collect (via hasSummary on each run), downloads, the class Studies tab and
// the Feedback Center (lib/classDashboard.js), and the Data Journal's study
// rows (lib/datasourceStudyRows.js). The frontend mirror is
// frontend/lib/runInclusion.js.

/** Whether the run contributed summary data. */
function runIsDone(run, summaryTokens) {
  return !!run?.token && !!summaryTokens?.has(run.token);
}

/** Whether the run counts as data: done and ticked for inclusion. */
function runCountsAsData(run, summaryTokens) {
  return !!run?.isIncluded && runIsDone(run, summaryTokens);
}

/**
 * Tokens of every run with summary data in these studies, read in one query.
 * @returns {Promise<Set<string>>}
 */
async function summaryTokensForStudies(prisma, studyIds) {
  const ids = [...new Set((studyIds || []).filter(Boolean).map(String))];
  if (!ids.length) return new Set();
  const rows = await prisma.summaryResult.findMany({
    where: { studyId: { in: ids }, metadataId: { not: null } },
    select: { metadataId: true },
  });
  return new Set(rows.map((row) => row.metadataId).filter(Boolean));
}

module.exports = { runIsDone, runCountsAsData, summaryTokensForStudies };
