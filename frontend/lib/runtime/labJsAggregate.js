// A Lab.js run's summary: the `aggregated` objects its rows carry (the
// survey builder puts every answer there, keyed by the question's variable
// name), merged in row order. Shared by /api/save and the browser, which
// hands the summary to conditional branching when the run ends, so it must
// not require server-only modules.

function aggregateLabJsRows(data) {
  return (Array.isArray(data) ? data : [])
    .filter((row) => row?.aggregated)
    .map((row) => row.aggregated)
    .reduce((previous, current) => ({ ...previous, ...current }), {});
}

module.exports = { aggregateLabJsRows };
