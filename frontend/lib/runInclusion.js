// What counts as data — the frontend mirror of keystone/lib/runInclusion.js.
//
// A run is one block a participant did. It is done when it contributed
// summary data (the server sends `hasSummary` on each run), and it counts as
// data when it is done and someone ticked it for inclusion. A ticked block
// without summary data never counts. Inclusion is always a person's choice:
// nothing here ticks or unticks runs.

/** Whether the run contributed summary data. */
function runIsDone(run) {
  return !!run?.hasSummary;
}

/** Whether the run counts as data: done and ticked for inclusion. */
function runCountsAsData(run) {
  return !!run?.isIncluded && runIsDone(run);
}

module.exports = { runIsDone, runCountsAsData };
